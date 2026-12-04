import { ref } from 'vue'

// Обрыв сети, блокировка или таймаут запроса — в отличие от ошибок самой базы.
export const isNetworkError = (e: unknown): boolean => {
  const err = (e ?? {}) as { name?: string; message?: string }
  return (
    err.name === 'AuthRetryableFetchError' ||
    err.name === 'TimeoutError' ||
    /Failed to fetch|Load failed|NetworkError|AbortError|TimeoutError/.test(err.message ?? '')
  )
}

// Человеческие сообщения для ошибок Supabase и сети.
export function errorMessage(e: unknown): string {
  const err = (e ?? {}) as { name?: string; code?: string; message?: string }
  const msg = err.message ?? ''
  if (isNetworkError(e)) return 'Нет связи с сервером. Проверьте интернет или включите VPN.'
  if (err.code === 'otp_expired') return 'Код неверный или устарел. Запросите новый.'
  // Лимит писем бывает минутным и часовым — точный срок не обещаем.
  if (err.code?.startsWith('over_')) return 'Слишком часто. Подождите немного и попробуйте снова.'
  if (msg.includes('invalid_invite')) return 'Ссылка-приглашение устарела. Попросите у руководителя новую.'
  if (msg.includes('not_signed_in')) return 'Сначала войдите по почте.'
  if (err.code === 'email_address_invalid') return 'Такой почты не существует. Проверьте адрес.'
  if (err.code === 'unexpected_failure' && /send|email|smtp/i.test(msg))
    return 'Письмо не отправилось — сбой почтовой службы. Попробуйте позже или скажите руководителю.'
  if (err.name === 'NotAllowedError' && /permission|clipboard/i.test(msg))
    return 'Браузер не дал скопировать. Выделите ссылку и скопируйте вручную.'
  if (err.name === 'QuotaExceededError') return 'На устройстве кончилось место. Освободите его и повторите.'
  if (msg.includes('Invalid Refresh Token')) return 'Вход истёк. Войдите снова.'
  if (msg.includes('central directory')) return 'Файл не читается — это не выгрузка MuseScore (.mxl).'
  if (msg.includes('The resource already exists')) return 'Такой файл уже есть в хранилище.'
  if (msg.includes('Object not found')) return 'Файл не найден в хранилище. Обновите страницу.'
  if (/maximum allowed size|Payload too large/i.test(msg)) return 'Файл слишком большой (лимит 50 МБ).'
  // 23503 бывает и не про позицию — «есть файлы» только для связки files → positions.
  if (err.code === '23503' && msg.includes('files_position_id'))
    return 'Нельзя удалить: у этой позиции есть файлы.'
  return msg || 'Что-то пошло не так.'
}

// Обёртка для кнопок: занятость и текст ошибки.
export function useAction() {
  const busy = ref(false)
  const error = ref('')
  async function run(fn: () => Promise<unknown>) {
    busy.value = true
    error.value = ''
    try {
      await fn()
    } catch (e) {
      error.value = errorMessage(e)
    } finally {
      busy.value = false
    }
  }
  return { busy, error, run }
}
