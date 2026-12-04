// Таймаут для запросов без своего сигнала (auth, Storage): при блокировке соединение
// часто не рвётся, а виснет — без таймаута кнопки крутились бы бесконечно.
export const HTTP_TIMEOUT = 15000

export function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (init?.signal) return fetch(input, init) // у PostgREST свой таймаут — чужой сигнал не трогаем
  return fetch(input, { ...init, signal: AbortSignal.timeout(HTTP_TIMEOUT) })
}
