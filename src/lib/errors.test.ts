import { describe, expect, it } from 'vitest'
import { errorMessage, isNetworkError } from './errors'

describe('errorMessage', () => {
  it('нет связи — в Chrome, Safari и из supabase-js', () => {
    expect(errorMessage(new TypeError('Failed to fetch'))).toMatch(/Нет связи/)
    expect(errorMessage(new TypeError('Load failed'))).toMatch(/Нет связи/)
    expect(errorMessage({ name: 'AuthRetryableFetchError', message: '{}' })).toMatch(/Нет связи/)
  })

  it('неверный или просроченный код', () => {
    expect(errorMessage({ code: 'otp_expired', message: 'Token has expired or is invalid' })).toMatch(/Код неверный/)
  })

  it('слишком частые запросы кода — лимит бывает минутным и часовым, не обещаем минуту', () => {
    expect(errorMessage({ code: 'over_email_send_rate_limit', message: 'rate limit' })).toMatch(/Подождите/)
    expect(errorMessage({ code: 'over_email_send_rate_limit', message: 'rate limit' })).not.toMatch(/минуту/)
    expect(errorMessage({ code: 'over_request_rate_limit', message: 'rate limit' })).toMatch(/Подождите/)
  })

  it('письмо не отправилось — сбой почтовой службы', () => {
    expect(errorMessage({ code: 'unexpected_failure', message: 'Error sending magic link email' })).toMatch(/письмо/i)
    expect(errorMessage({ code: 'unexpected_failure', message: 'Error sending magic link email' })).not.toMatch(/Error sending/)
  })

  it('несуществующая почта', () => {
    expect(errorMessage({ code: 'email_address_invalid', message: 'Email address is invalid' })).toMatch(/почт/i)
  })

  it('вступление без входа', () => {
    expect(errorMessage({ code: 'P0001', message: 'not_signed_in' })).toMatch(/войдите/i)
  })

  it('буфер обмена запрещён браузером', () => {
    expect(errorMessage({ name: 'NotAllowedError', message: 'Write permission denied.' })).toMatch(/скопир/i)
  })

  it('устаревшая ссылка-приглашение', () => {
    expect(errorMessage({ code: 'P0001', message: 'invalid_invite' })).toMatch(/Ссылка-приглашение устарела/)
  })

  it('позиция с файлами', () => {
    expect(
      errorMessage({ code: '23503', message: 'violates foreign key constraint "files_position_id_fkey"' }),
    ).toMatch(/есть файлы/)
  })

  it('23503 не про позицию — общая фраза, а не «есть файлы»', () => {
    const msg = errorMessage({ code: '23503', message: 'insert or update violates foreign key constraint "members_position_id_fkey"' })
    expect(msg).not.toMatch(/есть файлы/)
  })

  it('прочее — исходный текст или общая фраза', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom')
    expect(errorMessage(undefined)).toBe('Что-то пошло не так.')
  })

  it('место на устройстве кончилось', () => {
    expect(errorMessage({ name: 'QuotaExceededError', message: 'The quota has been exceeded.' })).toMatch(/место/i)
  })

  it('сессия отозвана сервером', () => {
    expect(errorMessage({ message: 'Invalid Refresh Token: Refresh Token Not Found' })).toMatch(/Вход истёк/)
  })

  it('битый архив .mxl', () => {
    expect(errorMessage(new Error("Can't find end of central directory : is this a zip file ?"))).toMatch(/MuseScore/)
  })

  it('ошибки хранилища по-русски', () => {
    expect(errorMessage({ message: 'The resource already exists', statusCode: '409' })).toMatch(/уже есть/)
    expect(errorMessage({ message: 'Object not found', statusCode: '404' })).toMatch(/не найден/i)
    expect(errorMessage({ message: 'The payload exceeded the maximum allowed size', statusCode: '413' })).toMatch(/большой/)
  })
})

describe('isNetworkError', () => {
  it('обрыв сети — да, ошибка базы — нет', () => {
    expect(isNetworkError({ message: 'TypeError: Failed to fetch' })).toBe(true)
    expect(isNetworkError({ name: 'AuthRetryableFetchError', message: '' })).toBe(true)
    expect(isNetworkError({ code: '42501', message: 'permission denied' })).toBe(false)
    expect(isNetworkError(undefined)).toBe(false)
  })
  it('запрос оборван по таймауту — тоже нет связи', () => {
    expect(isNetworkError({ message: 'AbortError: The user aborted a request.' })).toBe(true)
    expect(isNetworkError({ name: 'TimeoutError', message: 'signal timed out' })).toBe(true)
    expect(errorMessage({ message: 'AbortError: The user aborted a request.' })).toMatch(/Нет связи/)
  })
})
