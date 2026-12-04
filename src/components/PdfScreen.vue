<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
// legacy-сборка pdf.js работает и на старых iPad; современная требует свежий Safari.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
// wasm-декодеры для сканов (CCITT/JBIG2/JPX): без wasmUrl такие страницы рисуются белыми.
import jbig2Url from 'pdfjs-dist/wasm/jbig2.wasm?url'
import openjpegUrl from 'pdfjs-dist/wasm/openjpeg.wasm?url'
import qcmsUrl from 'pdfjs-dist/wasm/qcms_bg.wasm?url'
import quickjsUrl from 'pdfjs-dist/wasm/quickjs-eval.wasm?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
// Все wasm лежат в одной папке assets/ — префикс берём у любого из них.
void openjpegUrl
void qcmsUrl
void quickjsUrl
const wasmUrl = jbig2Url.slice(0, jbig2Url.lastIndexOf('/') + 1)

// Один воркер на все PDF пьесы: новый Web Worker на каждую — лишняя память на сцене.
let sharedWorker: pdfjs.PDFWorker | null = null
const worker = () => (sharedWorker ??= new pdfjs.PDFWorker())

const props = defineProps<{ blob: Blob; screen: number }>()
const emit = defineEmits<{ count: [n: number]; error: [message: string] }>()
const box = ref<HTMLDivElement>()
let task: pdfjs.PDFDocumentLoadingTask | null = null
let doc: pdfjs.PDFDocumentProxy | null = null
let seq = 0
let dead = false
// Готовые страницы: следующая рисуется заранее, поэтому листание мгновенное.
const rendered = new Map<number, Promise<HTMLCanvasElement>>()

// Вытесненную канву обнуляем: iOS держит её память, пока жив объект.
function evict(k: number) {
  rendered.get(k)?.then((c) => ((c.width = 0), (c.height = 0))).catch(() => {})
  rendered.delete(k)
}

function draw(page: number): Promise<HTMLCanvasElement> {
  let c = rendered.get(page)
  if (!c) {
    c = (async () => {
      const p = await doc!.getPage(page + 1)
      const base = p.getViewport({ scale: 1 })
      const scale = Math.min(box.value!.clientWidth / base.width, box.value!.clientHeight / base.height)
      const dpr = devicePixelRatio || 1
      const viewport = p.getViewport({ scale: scale * dpr })
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      canvas.style.width = `${viewport.width / dpr}px`
      canvas.style.height = `${viewport.height / dpr}px`
      await p.render({ canvas, viewport }).promise
      return canvas
    })()
    rendered.set(page, c)
  }
  return c
}

async function show() {
  // screen −1 — «последняя страница», число ещё неизвестно: не рисуем нулевую, ждём fixScreen.
  if (!doc || !box.value || props.screen < 0) return
  const ticket = ++seq
  const page = Math.max(0, Math.min(props.screen, doc.numPages - 1))
  const canvas = await draw(page)
  if (ticket !== seq) return
  box.value.replaceChildren(canvas)
  if (page + 1 < doc.numPages) draw(page + 1)
  for (const k of rendered.keys()) if (k < page - 1 || k > page + 1) evict(k)
}

function onResize() {
  for (const k of rendered.keys()) evict(k)
  show()
}

let observer: ResizeObserver | null = null
onMounted(async () => {
  try {
    const data = await props.blob.arrayBuffer()
    if (dead) return
    task = pdfjs.getDocument({ data: new Uint8Array(data), worker: worker(), wasmUrl })
    doc = await task.promise
    if (dead) return void task.destroy()
    emit('count', doc.numPages)
    await show()
    if (dead) return
    // ResizeObserver, а не resize окна: на сцене меняется и сам контейнер (плашки, поворот).
    observer = new ResizeObserver(onResize)
    observer.observe(box.value!)
  } catch (e) {
    if (!dead) emit('error', e instanceof Error ? e.message : String(e)) // иначе музыкант видит белый лист без объяснений
  }
})
watch(() => props.screen, show)
onBeforeUnmount(() => {
  dead = true
  observer?.disconnect()
  task?.destroy()
})
</script>

<template>
  <div ref="box" class="flex h-full w-full items-center justify-center bg-white" />
</template>
