<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { OpenSheetMusicDisplay } from 'opensheetmusicdisplay'
import { sliceScreens } from '../lib/stage'
import { parseXml } from '../lib/musicxml'
import { errorMessage } from '../lib/errors'

const props = defineProps<{ xml: string; screen: number; zoom: number }>()
const emit = defineEmits<{ layout: [screens: number[], systemOfMeasure: number[]]; error: [message: string] }>()
const box = ref<HTMLDivElement>()
const sheet = ref<HTMLDivElement>()
const tops = ref<number[]>([0]) // верх каждого экрана, px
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
  emit('layout', screens, systemOfMeasure)
}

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
  <div ref="box" class="h-full w-full overflow-hidden bg-white">
    <div
      ref="sheet"
      :style="{ transform: `translateY(-${tops[Math.max(0, Math.min(screen, tops.length - 1))]}px)` }"
    />
  </div>
</template>
