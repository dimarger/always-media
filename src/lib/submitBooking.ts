import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js';
import { requireSupabase } from './supabase';

/**
 * Отправка заявки через Edge Function submit-booking (Security Shield).
 * Прямой INSERT в leads для anon закрыт (миграция 20261212_security_shield.sql):
 * функция проверяет баны, honeypot, тайминг, Turnstile, дубли и rate limit,
 * сама пишет заявку service-ключом и зовёт notify-telegram.
 */
export interface BookingPayload {
  name: string;
  contact: string;
  city?: string | null;
  plan?: string | null;
  message?: string | null;
  source: 'site' | 'showcase';
  /** honeypot: у живого человека всегда пустое */
  company_website: string;
  /** Date.now() в момент открытия формы */
  form_loaded_at: number;
  turnstile_token?: string;
}

export type BookingResult = { ok: true } | { ok: false; status: number; message: string; retryAfter?: number };

export const BOOKING_MESSAGES = {
  rateLimited: 'Слишком много запросов, попробуйте через несколько минут',
  blocked: 'Отправка с вашего адреса заблокирована. Если это ошибка — напишите нам в WhatsApp.',
  tooFast: 'Форма отправлена слишком быстро. Проверьте данные и отправьте ещё раз через пару секунд.',
  turnstile: 'Подтвердите, что вы не робот, и отправьте ещё раз.',
  invalid: 'Проверьте имя и контакт (WhatsApp или email).',
  network: 'Нет связи с сервером. Попробуйте ещё раз или напишите нам в WhatsApp.',
  server: 'Что-то пошло не так. Попробуйте ещё раз или напишите нам в WhatsApp.',
} as const;

function field(body: unknown, key: string): unknown {
  return body && typeof body === 'object' && key in body ? (body as Record<string, unknown>)[key] : undefined;
}

function retryAfterOf(res: Response, body: unknown): number | undefined {
  const fromBody = Number(field(body, 'retry_after'));
  if (Number.isFinite(fromBody) && fromBody > 0) return fromBody;
  const fromHeader = Number(res.headers.get('Retry-After'));
  return Number.isFinite(fromHeader) && fromHeader > 0 ? fromHeader : undefined;
}

export async function submitBooking(payload: BookingPayload): Promise<BookingResult> {
  // fill_ms считаем на клиенте: проверка «слишком быстро» не зависит от расхождения часов
  const request = { ...payload, fill_ms: Math.max(0, Date.now() - payload.form_loaded_at) };
  const { data, error } = await requireSupabase().functions.invoke('submit-booking', { body: request });

  if (!error) {
    return field(data, 'ok') === true ? { ok: true } : { ok: false, status: 500, message: BOOKING_MESSAGES.server };
  }

  if (error instanceof FunctionsHttpError) {
    const res = error.context as Response;
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      // ответ не JSON — ориентируемся только на статус
    }
    const code = String(field(body, 'error') ?? '');
    const status = res.status;

    // Такая же заявка уже принята час назад (двойной клик / повтор): для человека это успех
    if (status === 409 || code === 'duplicate') return { ok: true };
    if (status === 429) {
      return {
        ok: false,
        status,
        message: code === 'too_fast' ? BOOKING_MESSAGES.tooFast : BOOKING_MESSAGES.rateLimited,
        retryAfter: retryAfterOf(res, body),
      };
    }
    if (status === 403) {
      return { ok: false, status, message: code === 'turnstile_failed' ? BOOKING_MESSAGES.turnstile : BOOKING_MESSAGES.blocked };
    }
    if (status === 400) return { ok: false, status, message: BOOKING_MESSAGES.invalid };
    return { ok: false, status, message: BOOKING_MESSAGES.server };
  }

  if (error instanceof FunctionsFetchError || error instanceof FunctionsRelayError) {
    return { ok: false, status: 0, message: BOOKING_MESSAGES.network };
  }
  return { ok: false, status: 0, message: BOOKING_MESSAGES.server };
}
