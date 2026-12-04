import { createClient } from '@supabase/supabase-js'
import { fetchWithTimeout } from './http'

// Таймаут: при блокировке соединение часто не рвётся, а виснет — без него кнопки крутились бы бесконечно.
// У PostgREST свой db.timeout, auth и Storage прикрывает fetchWithTimeout.
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY, {
  db: { timeout: 15000 },
  global: { fetch: fetchWithTimeout },
})
