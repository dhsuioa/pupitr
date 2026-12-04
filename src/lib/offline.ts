import type { FileRow, Member, Piece, Position, Setlist, SetlistItem } from './types'
import { errorMessage } from './errors'

// Снимок библиотеки на устройстве: из него интерфейс рисуется сразу, сеть только обновляет.
export type Snapshot = {
  user: { id: string; email: string | null }
  members: Member[]
  positions: Position[]
  pieces: Piece[]
  files: FileRow[]
  setlists: Setlist[]
}

const KEY = 'pupitr-snapshot'
// Версия снимка: формат поменяется — старый снимок отбрасываем, а не гадаем. Без версии — снимок эпохи v1, читается.
const SNAPSHOT_VERSION = 1

export function loadSnapshot(): Snapshot | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (!raw || typeof raw !== 'object') return null
    if (raw.v !== undefined && raw.v !== SNAPSHOT_VERSION) return null
    const { v: _v, ...snap } = raw
    return snap as Snapshot
  } catch {
    return null
  }
}

export function saveSnapshot(s: Snapshot) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...s, v: SNAPSHOT_VERSION }))
  } catch {
    // ponytail: переполнение localStorage молча пропускаем; библиотека — десятки КБ при лимите 5 МБ
  }
}

export const clearSnapshot = () => localStorage.removeItem(KEY)

// Файлы скачанных сетлистов лежат в Cache Storage; путь неизменяем, поэтому ключ — сам путь.
const CACHE = 'scores'
export const cacheKey = (path: string) => `/files/${path}`

// Для сетлиста нужны файлы своей позиции и партитуры каждой пьесы.
export function neededPaths(items: SetlistItem[], files: FileRow[], positionId: string | null): string[] {
  const ids = new Set(items.flatMap((it) => ('piece' in it ? [it.piece] : [])))
  return files
    .filter((f) => ids.has(f.piece_id) && (f.position_id === null || f.position_id === positionId))
    .map((f) => f.path)
}

export type OfflineStatus = 'empty' | 'ready' | 'partial' | 'none'
export const offlineStatus = (have: number, total: number): OfflineStatus =>
  total === 0 ? 'empty' : have === total ? 'ready' : have > 0 ? 'partial' : 'none'

// Статус проверяем по факту: Safari может удалить кэш по своим правилам.
export async function cachedCount(paths: string[]): Promise<number> {
  const cache = await caches.open(CACHE)
  const hits = await Promise.all(paths.map((p) => cache.match(cacheKey(p))))
  return hits.filter(Boolean).length
}

// Один пропавший файл не обрывает остальные: качаем всё, что можно, и в конце говорим, сколько не вышло.
export async function cacheFiles(paths: string[], fetchFile: (path: string) => Promise<Blob>, onProgress: (n: number) => void) {
  const cache = await caches.open(CACHE)
  // Просим не стирать кэш до скачивания (спека: при первом): частичный результат тоже надо беречь.
  await navigator.storage?.persist?.()
  const failed: unknown[] = []
  let done = 0
  for (const p of paths) {
    try {
      if (!(await cache.match(cacheKey(p)))) await cache.put(cacheKey(p), new Response(await fetchFile(p)))
    } catch (e) {
      failed.push(e)
    }
    onProgress(++done)
  }
  if (failed.length) throw new Error(`Не скачано ${failed.length} из ${paths.length}: ${errorMessage(failed[0])}`)
}

// ponytail: старые версии файлов из кэша не чистим — мегабайты; чистка по пути, когда понадобится
export const clearFiles = () => globalThis.caches?.delete(CACHE)

// Сначала с устройства; если файла там нет — из сети и сразу в кэш.
export async function getFile(path: string, fetchFile: (path: string) => Promise<Blob>): Promise<Blob> {
  const cache = await caches.open(CACHE)
  const hit = await cache.match(cacheKey(path))
  if (hit) return hit.blob()
  const blob = await fetchFile(path)
  await cache.put(cacheKey(path), new Response(blob))
  return blob
}

// На сцене сеть не ждём: если файла нет на устройстве и сеть молчит, говорим об этом через несколько секунд.
export function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer = 0
  const late = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error(message)), ms) as unknown as number))
  return Promise.race([promise, late]).finally(() => clearTimeout(timer))
}
