<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { OpenSheetMusicDisplay } from 'opensheetmusicdisplay'
import { sliceScreens } from '../lib/stage'
import { parseXml } from '../lib/musicxml'
import { errorMessage } from '../lib/errors'

const props = defineProps<{ xml: string; screen: number; zoom: number; highlight?: number | null }>()
const emit = defineEmits<{ layout: [screens: number[], systemOfMeasure: number[]]; error: [message: string] }>()
const box = ref<HTMLDivElement>()
const sheet = ref<HTMLDivElement>()
const tops = ref<number[]>([0]) // верх каждого экрана, px
const bounds = ref<{ top: number; bottom: number }[]>([]) // границы строк, px — для подсветки
const sysOfMeasure = ref<number[]>([])
// ponytail: unitInPixels из VexFlowMusicSheetDrawer OSMD 2.2; сверить при смене версии
const UNIT = 10
let osmd: OpenSheetMusicDisplay | null = null

function layout() {
  const systems = osmd!.GraphicSheet.MusicPages.flatMap((p) => p.MusicSystems)
  const px = systems.map((s) => {
    const b = s.PositionAndShape
    return {
      top: (b.AbsolutePosition.y + b.BorderMarginTop) * UNIT * props.zoom,
      bottom: (b.AbsolutePosition.y + b.BorderMarginBottom) * UNIT * props.zoom,
    }
  })
  if (px.length) px[0].top = 0 // заголовок пьесы — часть первого экрана
  const screens = sliceScreens(px, box.value!.clientHeight)
  tops.value = screens.map((k) => px[k]?.top ?? 0)
  // Такт внутри мультипаузы может не иметь своей графики — берём строку предыдущего.
  let last = 0
  const systemOfMeasure = osmd!.GraphicSheet.MeasureList.map((row) => {
    const sys = row?.find((m) => m?.ParentMusicSystem)?.ParentMusicSystem
    if (sys) last = systems.indexOf(sys)
    return last
  })
  bounds.value = px
  sysOfMeasure.value = systemOfMeasure
  emit('layout', screens, systemOfMeasure)
}

const curTop = computed(() => tops.value[Math.max(0, Math.min(props.screen, tops.value.length - 1))])
// Полоса подсветки текущей строки: сиблинг sheet (OSMD чистит sheet при перерисовке),
// поэтому сами вычитаем тот же translateY, что применён к sheet.
const hl = computed(() => {
  const m = props.highlight
  if (m == null || !bounds.value.length) return null
  const sys = sysOfMeasure.value[Math.min(m, sysOfMeasure.value.length - 1)] ?? 0
  const b = bounds.value[Math.min(sys, bounds.value.length - 1)]
  if (!b) return null
  return { top: `${b.top - curTop.value}px`, height: `${Math.max(0, b.bottom - b.top)}px` }
})

let loaded = false
let timer = 0
function render() {
  if (!loaded) return // до окончания load GraphicSheet нет — рендерить нечего
  osmd!.zoom = props.zoom
  osmd!.render()
  layout()
}
// Перерисовка OSMD тяжёлая: повороты и шаги масштаба сливаем в один прогон.
function renderSoon() {
  clearTimeout(timer)
  timer = window.setTimeout(render, 150)
}

let observer: ResizeObserver | null = null
onMounted(async () => {
  osmd = new OpenSheetMusicDisplay(sheet.value!, {
    autoResize: false,
    backend: 'svg',
    drawTitle: true,
    drawSubtitle: false,
    drawComposer: false,
    drawCredits: false,
    drawPartNames: false,
  })
  try {
    // Документ, а не строка: OSMD принимает строку только с <?xml…?> в начале.
    await osmd.load(parseXml(props.xml))
    loaded = true
    render()
    // ResizeObserver, а не resize окна: на сцене меняется и сам контейнер (плашки, поворот).
    observer = new ResizeObserver(renderSoon)
    observer.observe(box.value!)
  } catch (e) {
    emit('error', errorMessage(e)) // иначе музыкант видит белый лист без объяснений
  }
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  observer?.disconnect()
})
watch(() => props.zoom, renderSoon)
</script>

<template>
  <div ref="box" class="relative h-full w-full overflow-hidden bg-white">
    <div
      ref="sheet"
      :style="{ transform: `translateY(-${curTop}px)` }"
    />
    <div v-if="hl" class="pointer-events-none absolute inset-x-0 z-10 bg-amber-300/25" :style="hl" />
  </div>
</template>
