// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { cacheFiles, cacheKey, loadSnapshot, saveSnapshot, type Snapshot } from './offline'

describe('снимок', () => {
  const snap = {
    user: { id: 'u', email: null },
    members: [], positions: [], pieces: [], files: [], setlists: [],
  } as Snapshot

  it('ключ кэша — абсолютный путь по спеке', () => expect(cacheKey('a/1.pdf')).toBe('/files/a/1.pdf'))

  it('записан и прочитан — без изменений', () => {
    saveSnapshot(snap)
    expect(loadSnapshot()).toEqual(snap)
  })

  it('снимок без версии (старый) читается, с чужой версией — отбрасывается', () => {
    saveSnapshot(snap)
    const raw = JSON.parse(localStorage.getItem('pupitr-snapshot')!)
    expect(raw.v).toBe(1)
    delete raw.v
    localStorage.setItem('pupitr-snapshot', JSON.stringify(raw))
    expect(loadSnapshot()).toEqual(snap)
    raw.v = 99
    localStorage.setItem('pupitr-snapshot', JSON.stringify(raw))
    expect(loadSnapshot()).toBeNull()
  })
})

describe('cacheFiles', () => {
  it('просим браузер не стирать кэш до начала скачивания, а не после', async () => {
    const persist = vi.fn(async () => true)
    Object.defineProperty(navigator, 'storage', { value: { persist }, configurable: true })
    // jsdom-Blob без .stream ломает undici-Response на Node 22 (CI); тесту нужен только вызов persist.
    vi.stubGlobal('Response', class { constructor(_body?: unknown) {} })
    ;(globalThis as { caches?: unknown }).caches = {
      open: async () => ({ match: async () => undefined, put: async () => {} }),
    }
    await cacheFiles(['a'], async () => new Blob(['a']), () => {})
    expect(persist).toHaveBeenCalledTimes(1)
  })
})
