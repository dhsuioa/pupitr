<script setup lang="ts">
import { ref, watch } from 'vue'
import { useApp, type SetlistItem } from '../stores/app'
import type { Prefs } from '../lib/stage'
import type { Piece } from '../lib/types'

const props = defineProps<{ items: SetlistItem[]; current: number; piece?: Piece | null }>()
const emit = defineEmits<{ go: [k: number]; close: []; exit: [] }>()
const prefs = defineModel<Prefs>('prefs', { required: true })
const viewAs = defineModel<string | null>('viewAs', { required: true })
const app = useApp()
const title = (it: SetlistItem) =>
  'piece' in it ? (app.pieces.find((p) => p.id === it.piece)?.title ?? 'пьеса удалена') : it.label
const zoom = (d: number) => (prefs.value = { ...prefs.value, zoom: Math.min(2.5, Math.max(0.5, +(prefs.value.zoom + d).toFixed(2))), zoomManual: true })
// Возврат к автомасштабу по ширине экрана.
const zoomAuto = () => (prefs.value = { ...prefs.value, zoomManual: false, zoom: Math.min(2, Math.max(1, Math.round(innerWidth / 100) / 10)) })

// Темп текущей пьесы — тот же, что в её карточке; сохраняется по уходу из поля.
const bpm = ref('')
const beats = ref('')
watch(
  () => props.piece,
  (p) => {
    bpm.value = p?.bpm ? String(p.bpm) : ''
    beats.value = p?.beats_per_bar ? String(p.beats_per_bar) : ''
  },
  { immediate: true },
)
const num = (s: string) => (s.trim() ? Number(s.replace(',', '.')) : null)
function saveTempo() {
  const p = props.piece
  if (!p) return
  const b = num(bpm.value)
  const bt = num(beats.value)
  if ((b !== null && !(b > 0)) || (bt !== null && !(Number.isInteger(bt) && bt > 0))) {
    // Невалидное не сохраняем — возвращаем, что было.
    bpm.value = p.bpm ? String(p.bpm) : ''
    beats.value = p.beats_per_bar ? String(p.beats_per_bar) : ''
    return
  }
  void app.savePiece({ id: p.id, title: p.title, duration_sec: p.duration_sec, bpm: b, beats_per_bar: bt })
}
</script>

<template>
  <div class="absolute inset-0 z-20 overflow-y-auto bg-neutral-950/95 p-4 text-neutral-100" @click.stop>
    <div class="mx-auto max-w-lg space-y-5">
      <div class="flex items-center justify-between">
        <button class="btn" @click="emit('close')">Закрыть (Esc)</button>
        <button class="link" @click="emit('exit')">Выйти со сцены</button>
      </div>
      <section class="space-y-1">
        <h2 class="font-medium">Сетлист</h2>
        <button
          v-for="(it, k) in items" :key="k" class="block w-full rounded px-3 py-2 text-left"
          :class="k === current ? 'bg-amber-400 text-black' : 'bg-neutral-800'" @click="emit('go', k)"
        >{{ k + 1 }}. {{ title(it) }}</button>
      </section>
      <section class="space-y-2">
        <h2 class="font-medium">Партия</h2>
        <select v-model="viewAs" class="input mt-0">
          <option :value="null">Партитура целиком</option>
          <option v-for="p in app.positions" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
      </section>
      <section class="space-y-2">
        <h2 class="font-medium">Формат, если есть оба</h2>
        <div class="flex gap-2">
          <button class="btn" :class="{ 'ring-2 ring-amber-400': prefs.prefer === 'pdf' }" @click="prefs = { ...prefs, prefer: 'pdf' }">PDF</button>
          <button class="btn" :class="{ 'ring-2 ring-amber-400': prefs.prefer === 'musicxml' }" @click="prefs = { ...prefs, prefer: 'musicxml' }">MusicXML</button>
        </div>
      </section>
      <section class="space-y-2">
        <h2 class="font-medium">Масштаб MusicXML: {{ Math.round(prefs.zoom * 100) }}%{{ prefs.zoomManual ? '' : ' (авто)' }}</h2>
        <div class="flex gap-2">
          <button class="btn" @click="zoom(-0.1)">−</button>
          <button class="btn" @click="zoom(0.1)">+</button>
          <button v-if="prefs.zoomManual" class="btn" @click="zoomAuto">Авто</button>
        </div>
      </section>
      <section v-if="piece" class="space-y-2">
        <h2 class="font-medium">Темп пьесы</h2>
        <p class="text-sm text-neutral-400">Нужен для автолистания и подсветки, если темпа нет в самом файле.</p>
        <div class="flex gap-2">
          <label class="block flex-1">BPM <input v-model="bpm" inputmode="decimal" class="input" @change="saveTempo" /></label>
          <label class="block flex-1">Долей в такте <input v-model="beats" inputmode="numeric" class="input" @change="saveTempo" /></label>
        </div>
      </section>
      <section class="space-y-2">
        <h2 class="font-medium">PDF: листать раньше на {{ prefs.lead }} такт(а)</h2>
        <p class="text-sm text-neutral-400">Страница перевернётся, когда начнётся её последний такт (при 1). 0 — ровно на границе.</p>
        <div class="flex gap-2">
          <button class="btn" @click="prefs = { ...prefs, lead: Math.max(0, prefs.lead - 1) }">−</button>
          <button class="btn" @click="prefs = { ...prefs, lead: Math.min(4, prefs.lead + 1) }">+</button>
        </div>
      </section>
    </div>
  </div>
</template>
