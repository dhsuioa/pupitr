import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchWithTimeout } from './http'

const realFetch = globalThis.fetch
afterEach(() => (globalThis.fetch = realFetch))

describe('fetchWithTimeout', () => {
  it('запросу без сигнала добавляет таймаут', async () => {
    globalThis.fetch = vi.fn(async () => new Response('ok'))
    await fetchWithTimeout('https://x.test/')
    const init = vi.mocked(globalThis.fetch).mock.calls[0][1]
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it('чужой сигнал не трогаем — у PostgREST свой таймаут', async () => {
    globalThis.fetch = vi.fn(async () => new Response('ok'))
    const mine = new AbortController().signal
    await fetchWithTimeout('https://x.test/', { signal: mine })
    expect(vi.mocked(globalThis.fetch).mock.calls[0][1]?.signal).toBe(mine)
  })

  it('наш сигнал обрывает висящий запрос', async () => {
    globalThis.fetch = vi.fn(
      (_input, init) =>
        new Promise<Response>((_, reject) =>
          init?.signal?.addEventListener('abort', () => reject(new DOMException('signal timed out', 'TimeoutError'))),
        ),
    )
    const orig = AbortSignal.timeout
    vi.spyOn(AbortSignal, 'timeout').mockImplementation(((ms: number) => orig(10)) as typeof AbortSignal.timeout)
    await expect(fetchWithTimeout('https://x.test/')).rejects.toThrow(/timed out/)
    vi.mocked(AbortSignal.timeout).mockRestore()
  })
})
