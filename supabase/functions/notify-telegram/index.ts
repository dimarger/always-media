// Supabase Edge Function: notify-telegram
// Отправляет уведомление о новой заявке в Telegram.
// Токен бота и chat id живут ТОЛЬКО в секретах функции:
//   supabase secrets set TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=...
// SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY Supabase подставляет сам.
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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

interface Lead {
  id: string;
  created_at: string;
  name: string;
  contact: string;
  city: string | null;
  plan: string | null;
  message: string | null;
  source: string;
}

Deno.serve(async (req: Request) => {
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
    .select('id, created_at, name, contact, city, plan, message, source')
    .maybeSingle();

  if (error) return json({ error: 'db_error' }, 500);
  if (!data) return json({ ok: true, skipped: true });

  const lead = data as Lead;
  const lines = [
    '<b>Новая заявка · always.media</b>',
    '',
    `<b>Passenger:</b> ${esc(lead.name)}`,
    `<b>Gate (контакт):</b> ${esc(lead.contact)}`,
    lead.city ? `<b>From:</b> ${esc(lead.city)}` : '',
    lead.plan ? `<b>Flight plan:</b> ${esc(lead.plan)}` : '',
    lead.message ? `\n${esc(lead.message)}` : '',
    '',
    `<i>${esc(new Date(lead.created_at).toISOString())} · ${esc(lead.source)}</i>`,
  ].filter((l) => l !== '');

  const tg = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: lines.join('\n'),
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
  });

  if (!tg.ok) {
    // Откатываем отметку, чтобы можно было повторить
    await db.from('leads').update({ notified_at: null }).eq('id', leadId);
    return json({ error: 'telegram_error', status: tg.status }, 502);
  }

  return json({ ok: true });
});
