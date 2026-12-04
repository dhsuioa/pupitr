import { describe, expect, it, vi } from 'vitest'
import { cacheFiles, getFile, neededPaths, offlineStatus, withTimeout } from './offline'
import type { FileRow } from './types'

const file = (id: string, piece_id: string, position_id: string | null): FileRow => ({
  id, piece_id, position_id, kind: 'pdf', path: `${piece_id}/${id}.pdf`, name: `${id}.pdf`, part_names: [], bars_per_page: null,
})
const files = [file('s', 'a', null), file('bass', 'a', 'p-bass'), file('gtr', 'a', 'p-gtr'), file('s2', 'b', null), file('x', 'c', null)]

describe('neededPaths', () => {
  it('своя партия и партитура каждой пьесы сетлиста, чужие партии и другие пьесы — нет', () => {
    expect(neededPaths([{ piece: 'a' }, { label: 'Антракт', sec: 900 }, { piece: 'b' }], files, 'p-bass')).toEqual([
      'a/s.pdf', 'a/bass.pdf', 'b/s2.pdf',
    ])
  })
  it('без позиции — только партитуры', () => {
    expect(neededPaths([{ piece: 'a' }], files, null)).toEqual(['a/s.pdf'])
  })
  it('удалённая пьеса ничего не добавляет', () => {
    expect(neededPaths([{ piece: 'gone' }], files, 'p-bass')).toEqual([])
  })
})

describe('offlineStatus', () => {
  it('нет нот, всё скачано, часть, ничего', () => {
    expect(offlineStatus(0, 0)).toBe('empty')
    expect(offlineStatus(3, 3)).toBe('ready')
    expect(offlineStatus(1, 3)).toBe('partial')
    expect(offlineStatus(0, 3)).toBe('none')
  })
})

describe('getFile', () => {
  it('первый раз — из сети и в кэш, второй — с устройства без сети', async () => {
    const store = new Map<string, Response>()
    ;(globalThis as { caches?: unknown }).caches = {
      open: async () => ({
        match: async (k: string) => store.get(k)?.clone(),
        put: async (k: string, r: Response) => void store.set(k, r),
      }),
    }
    const fetchFile = vi.fn(async () => new Blob(['ноты']))
    expect(await (await getFile('a/1.pdf', fetchFile)).text()).toBe('ноты')
    expect(await (await getFile('a/1.pdf', fetchFile)).text()).toBe('ноты')
    expect(fetchFile).toHaveBeenCalledTimes(1)
  })
})

describe('cacheFiles', () => {
  it('один пропавший файл не обрывает остальные; в конце — сводная ошибка', async () => {
    const store = new Map<string, Response>()
    ;(globalThis as { caches?: unknown }).caches = {
      open: async () => ({
        match: async (k: string) => store.get(k)?.clone(),
        put: async (k: string, r: Response) => void store.set(k, r),
      }),
    }
    const fetchFile = async (p: string) => {
      if (p === 'b') throw new Error('Object not found')
      return new Blob([p])
    }
    const progress: number[] = []
    await expect(cacheFiles(['a', 'b', 'c'], fetchFile, (n) => progress.push(n))).rejects.toThrow(/Не скачано 1 из 3/)
    expect([...store.keys()]).toEqual(['/files/a', '/files/c'])
    expect(progress).toEqual([1, 2, 3])
  })
})

describe('withTimeout', () => {
  it('успел — значение, не успел — понятная ошибка', async () => {
    await expect(withTimeout(Promise.resolve(7), 50, 'долго')).resolves.toBe(7)
    await expect(withTimeout(new Promise(() => {}), 10, 'Ноты не скачаны на это устройство')).rejects.toThrow('Ноты не скачаны')
  })
})
