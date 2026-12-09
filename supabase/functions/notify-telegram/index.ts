// Supabase Edge Function: notify-telegram
// Отправляет уведомление о новой заявке (boarding pass) в Telegram.
// Токен бота и chat id живут ТОЛЬКО в секретах функции:
//   supabase secrets set TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=...
// SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY Supabase подставляет сам.
//
// Шаблон карточки, правила пустых полей и экранирование MarkdownV2:
// TELEGRAM_BOT_SPEC.md (корень репозитория). Поля — только из schema.sql.
//
// Защита от злоупотреблений: функция принимает только lead_id, сама читает
// заявку из базы service-ключом и отправляет уведомление ровно один раз
// (атомарно проставляет notified_at) и только для свежих заявок (15 мин).
import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FRESH_MS = 15 * 60 * 1000;

// Символы, обязательные для экранирования в MarkdownV2 (Telegram docs).
const MD_V2_SPECIALS = /([_*\[\]()~`>#+=|{}.!\\-])/g;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

/** Экранирование динамической строки под parse_mode MarkdownV2. */
function mdEscape(value: unknown): string {
  return String(value ?? '').replace(MD_V2_SPECIALS, '\\$1');
}

interface Lead {
  created_at: string;
  name: string;
  contact: string;
  city: string | null;
  plan: string | null;
  message: string | null;
}

/** Тот же алгоритм хэша, что в src/lib/media.ts (алгоритм из брендинг.html). */
function hashString(s: string): number {
  return [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
}

/** Номер заявки: AM 100–AM 999, всегда три знака — как на посадочном талоне. */
function flightNumber(seed: string): string {
  return 'AM ' + String((hashString(seed) % 900) + 100);
}

/** Время создания в UTC+3: 09 Dec 2026, 15:59 */
function boardingTime(iso: string): string {
  const t = new Date(new Date(iso).getTime() + 3 * 60 * 60 * 1000);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(t.getUTCDate())} ${months[t.getUTCMonth()]} ${t.getUTCFullYear()}, ${p(t.getUTCHours())}:${p(t.getUTCMinutes())}`;
}

/** Карточка по шаблону из TELEGRAM_BOT_SPEC.md, раздел 5. */
function buildText(lead: Lead): string {
  const name = lead.name.trim() || '—';
  const contact = lead.contact.trim() || '—';
  const plan = lead.plan?.trim() || '—';
  const from = lead.city?.trim() || 'Haifa';
  // Seed номера рейса повторяет LeadForm.tsx: shownName + shownCity.
  const seed = (lead.name.trim() || 'Your client') + from;

  const lines = [
    `✈ ${flightNumber(seed)} — boarding pass`,
    `Passenger · ${mdEscape(name)}`,
    `Flight plan · ${mdEscape(plan)}`,
    `Gate · ${mdEscape(contact)}`,
    `From · ${mdEscape(from)}`,
    `Boarding · ${boardingTime(lead.created_at)}`,
  ];

  // Пустое сообщение просто не выводим — без пустого блока в конце.
  const message = lead.message?.trim();
  if (message) lines.push('', mdEscape(message));

  return lines.join('\n');
}

type Db = ReturnType<typeof createClient>;

/** Откат отметки об уведомлении: best-effort, ответ webhook не ломаем. */
async function rollbackNotified(db: Db, leadId: string): Promise<void> {
  try {
    await db.from('leads').update({ notified_at: null }).eq('id', leadId);
  } catch {
    // ошибку отката игнорируем: главное — вернуть ответ вызывающей стороне
  }
}

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
  const chatId = Deno.env.get('TELEGRAM_CHAT_ID');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!botToken || !chatId || !supabaseUrl || !serviceKey) {
    return json({ error: 'not_configured' }, 500);
  }

  let leadId = '';
  try {
    const body = await req.json();
    leadId = String(body?.lead_id ?? '');
  } catch {
    return json({ error: 'bad_json' }, 400);
  }
  if (!UUID_RE.test(leadId)) return json({ error: 'bad_lead_id' }, 400);

  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  // Атомарно «забираем» заявку: только если ещё не уведомляли и она свежая.
  const { data, error } = await db
    .from('leads')
    .update({ notified_at: new Date().toISOString() })
    .eq('id', leadId)
    .is('notified_at', null)
    .eq('status', 'new')
    .gte('created_at', new Date(Date.now() - FRESH_MS).toISOString())
    .select('created_at, name, contact, city, plan, message')
    .maybeSingle();

  if (error) return json({ error: 'db_error' }, 500);
  if (!data) return json({ ok: true, skipped: true });

  const text = buildText(data as Lead);

  // Ошибка Telegram API не должна ронять webhook: откатываем отметку
  // и возвращаем JSON-ответ.
  let tg: Response;
  try {
    tg = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'MarkdownV2',
        disable_web_page_preview: true,
      }),
    });
  } catch {
    await rollbackNotified(db, leadId);
    return json({ error: 'telegram_unreachable' }, 502);
  }

  if (!tg.ok) {
    await rollbackNotified(db, leadId);
    return json({ error: 'telegram_error', status: tg.status }, 502);
  }

  return json({ ok: true });
}

// Любой необработанный сбой превращается в JSON-ответ вместо падения.
Deno.serve(async (req: Request) => {
  try {
    return await handle(req);
  } catch {
    return json({ error: 'internal_error' }, 500);
  }
});
