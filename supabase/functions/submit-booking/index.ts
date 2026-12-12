// Supabase Edge Function: submit-booking — Security Shield.
// Единственная точка входа для заявок с сайта (LeadForm, BookConfigurator).
// Прямой INSERT в leads с anon-ключа закрыт миграцией
// migrations/20261212_security_shield.sql — заявку пишет только эта функция
// service-ключом и только после трёх уровней проверок:
//
//   1. Бан-лист: IP или его подсеть (/24, IPv6 /48) в blocked_ips → 403.
//      Флуд (≥ 20 обращений за 10 мин с одного IP) → автобан + 429.
//   2. Ловушки для ботов: honeypot-поле company_website (бан на 7 дней,
//      боту — фейковый 200), отправка быстрее 2.5 с → 429,
//      Cloudflare Turnstile (только если задан TURNSTILE_SECRET_KEY) → 403.
//   3. Анти-флуд: дубль (SHA-256 контакт + текст заявки) за 1 час → 409;
//      скользящее окно по IP и подсети (10 мин / 24 ч, лимиты из
//      security_settings) → автобан + 429 с Retry-After. Повторный нарушитель
//      (IP уже банили раньше) → бан навсегда.
//
// Under Attack Mode (флаг в /admin → Security): 1 заявка за 15 минут с IP
// и подсети, тайминг ≥ 4 с, дубли за 24 ч, honeypot включён всегда, флуд ≥ 10.
//
// Каждое обращение пишется в security_logs. При всплеске блокировок
// (5 за 5 минут с одного IP/подсети, далее каждые 25) — алерт в Telegram.
//
// Секреты (supabase secrets set ...):
//   TELEGRAM_BOT_TOKEN + TELEGRAM_ADMIN_CHAT_ID (или TELEGRAM_CHAT_ID) — алерты;
//   TURNSTILE_SECRET_KEY — необязательно, включает проверку Turnstile
//   (тогда на фронте нужен VITE_TURNSTILE_SITE_KEY, иначе все заявки будут 403).
// SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY Supabase подставляет сам.
//
// Деплой: supabase functions deploy submit-booking --no-verify-jwt
import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Expose-Headers': 'Retry-After',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const TG_TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '';
const TG_ADMIN_CHAT = Deno.env.get('TELEGRAM_ADMIN_CHAT_ID') || Deno.env.get('TELEGRAM_CHAT_ID') || '';
const TURNSTILE_SECRET = Deno.env.get('TURNSTILE_SECRET_KEY') ?? '';

const MAX_BODY_BYTES = 16 * 1024;
const MIN_FILL_MS = 2500;
const MIN_FILL_MS_ATTACK = 4000;
const HONEYPOT_BAN_HOURS = 24 * 7;
const FLOOD_EVENTS_10M = 20;
const FLOOD_EVENTS_10M_ATTACK = 10;
const SUBNET_FACTOR = 3; // подсеть = несколько человек (офис, мобильный NAT) → лимит ×3
const ALERT_THRESHOLD = 5; // блокировок за 5 минут
const ALERT_EVERY = 25; // после порога — напоминание каждые N
const LOG_CAP_BANNED_5M = 60; // забаненный IP не раздувает security_logs бесконечно
const SOURCES = new Set(['site', 'showcase']);

const db = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Status =
  | 'allowed'
  | 'rate_limited'
  | 'blocked_ip'
  | 'honeypot'
  | 'fast_submit'
  | 'duplicate_spam'
  | 'turnstile_failed';

type BanType = 'auto_rate_limit' | 'auto_honeypot' | 'auto_flood' | 'manual';

interface Settings {
  max_requests_per_10m: number;
  max_requests_per_24h: number;
  auto_ban_duration_hours: number;
  enable_honeypot: boolean;
  under_attack_mode: boolean;
  enable_telegram_alerts: boolean;
}

const DEFAULT_SETTINGS: Settings = {
  max_requests_per_10m: 3,
  max_requests_per_24h: 10,
  auto_ban_duration_hours: 24,
  enable_honeypot: true,
  under_attack_mode: false,
  enable_telegram_alerts: true,
};

interface Ban {
  id: string;
  ip_address: string;
  ban_type: BanType;
  reason: string | null;
  expires_at: string | null;
}

interface Check {
  settings: Partial<Settings> | null;
  ban: Ban | null;
  ip_events_10m: number;
  ip_allowed_10m: number;
  ip_allowed_15m: number;
  ip_allowed_24h: number;
  subnet_allowed_10m: number;
  subnet_allowed_15m: number;
  subnet_allowed_24h: number;
  ip_blocks_5m: number;
  subnet_blocks_5m: number;
  duplicates_1h: number;
  duplicates_24h: number;
}

const EMPTY_CHECK: Check = {
  settings: null,
  ban: null,
  ip_events_10m: 0,
  ip_allowed_10m: 0,
  ip_allowed_15m: 0,
  ip_allowed_24h: 0,
  subnet_allowed_10m: 0,
  subnet_allowed_15m: 0,
  subnet_allowed_24h: 0,
  ip_blocks_5m: 0,
  subnet_blocks_5m: 0,
  duplicates_1h: 0,
  duplicates_24h: 0,
};

interface ClientInfo {
  ip: string; // 'unknown', если адрес не определён
  subnet: string | null;
  country: string | null;
  ua: string | null;
}

interface Input {
  name: string;
  contact: string;
  city: string | null;
  plan: string | null;
  message: string | null;
  source: string;
  honeypot: string;
  fillMs: number;
  turnstileToken: string;
}

interface Ctx {
  client: ClientInfo;
  check: Check;
  settings: Settings;
  fingerprint: string | null;
  degraded: boolean; // security_check недоступен (например, миграция ещё не применена)
}

interface BanResult {
  id: string;
  expiresAt: string | null;
  repeat: boolean;
}

// ---------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------

function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra },
  });
}

function tooMany(error: string, retryAfter: number | null): Response {
  const header = String(Math.max(1, Math.round(retryAfter ?? 86400)));
  return json({ error, retry_after: retryAfter === null ? null : Math.round(retryAfter) }, 429, { 'Retry-After': header });
}

/** Фоновая задача после ответа (Telegram, очистка логов) — не задерживает форму. */
function background(task: Promise<unknown>): void {
  const safe = task.catch((e) => console.error('submit-booking background task failed', e));
  const rt = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
  rt?.waitUntil?.(safe);
}

// ---------------------------------------------------------------------
// Клиент: IP, подсеть, страна, User-Agent
// ---------------------------------------------------------------------

const IPV4_RE = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const HEXTET_RE = /^[0-9a-f]{1,4}$/i;

/** Раскрывает IPv6 до 8 групп (без ведущих нулей) или null, если строка не IPv6. */
function expandIpv6(ip: string): string[] | null {
  if (!ip.includes(':')) return null;
  const parts = ip.split('::');
  if (parts.length > 2) return null;
  const head = parts[0] ? parts[0].split(':') : [];
  const tail = parts.length === 2 && parts[1] ? parts[1].split(':') : [];
  let groups: string[];
  if (parts.length === 1) {
    groups = head;
  } else {
    const missing = 8 - head.length - tail.length;
    if (missing < 1) return null;
    groups = [...head, ...Array<string>(missing).fill('0'), ...tail];
  }
  if (groups.length !== 8 || !groups.every((g) => HEXTET_RE.test(g))) return null;
  return groups.map((g) => parseInt(g, 16).toString(16));
}

/** Нормализует адрес: IPv4 как есть, IPv4-mapped IPv6 → IPv4, IPv6 → полная форма. */
function normalizeIp(raw: string): string | null {
  let ip = raw.trim().toLowerCase();
  if (ip.startsWith('[') && ip.includes(']')) ip = ip.slice(1, ip.indexOf(']'));
  ip = ip.split('%')[0];
  if (IPV4_RE.test(ip)) return ip;
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped && IPV4_RE.test(mapped[1])) return mapped[1];
  const v6 = expandIpv6(ip);
  return v6 ? v6.join(':') : null;
}

/** IPv4 → a.b.c.0/24, IPv6 → первые 3 группы /48. */
function subnetOf(ip: string): string | null {
  if (IPV4_RE.test(ip)) return ip.split('.').slice(0, 3).join('.') + '.0/24';
  const v6 = expandIpv6(ip);
  return v6 ? v6.slice(0, 3).join(':') + '::/48' : null;
}

function readClient(req: Request): ClientInfo {
  const h = req.headers;
  const candidates = [
    h.get('cf-connecting-ip'),
    h.get('x-real-ip'),
    (h.get('x-forwarded-for') ?? '').split(',')[0],
  ];
  let ip = 'unknown';
  for (const c of candidates) {
    const n = c ? normalizeIp(c) : null;
    if (n) {
      ip = n;
      break;
    }
  }
  const country = (h.get('cf-ipcountry') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || null;
  const ua = (h.get('user-agent') ?? '').slice(0, 400) || null;
  return { ip, subnet: ip === 'unknown' ? null : subnetOf(ip), country, ua };
}

// ---------------------------------------------------------------------
// Тело запроса
// ---------------------------------------------------------------------

function str(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max + 1) : '';
}

function readInput(body: Record<string, unknown>): Input {
  const fillFromClient = Number(body.fill_ms);
  const loadedAt = Number(body.form_loaded_at);
  // fill_ms считает браузер (не зависит от расхождения часов), form_loaded_at — запасной вариант
  const fillMs = Number.isFinite(fillFromClient)
    ? fillFromClient
    : Number.isFinite(loadedAt) && loadedAt > 0
      ? Date.now() - loadedAt
      : Number.NaN;
  return {
    name: str(body.name, 120),
    contact: str(body.contact, 160),
    city: str(body.city, 120) || null,
    plan: str(body.plan, 120) || null,
    message: str(body.message, 2000) || null,
    source: str(body.source, 40) || 'site',
    honeypot: typeof body.company_website === 'string' ? body.company_website.trim() : body.company_website ? 'x' : '',
    fillMs,
    turnstileToken: str(body.turnstile_token, 4096),
  };
}

function validate(input: Input): string | null {
  if (input.name.length < 1 || input.name.length > 120) return 'name';
  if (input.contact.length < 3 || input.contact.length > 160) return 'contact';
  if (input.city && input.city.length > 120) return 'city';
  if (input.plan && input.plan.length > 120) return 'plan';
  if (input.message && input.message.length > 2000) return 'message';
  if (!SOURCES.has(input.source)) return 'source';
  return null;
}

async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Отпечаток для поиска дублей: контакт без пробелов + текст заявки (сообщение и план). */
function fingerprintOf(input: Input): Promise<string> | null {
  const contact = input.contact.toLowerCase().replace(/\s+/g, '');
  if (!contact) return null;
  const text = [input.message, input.plan]
    .map((v) => (v ?? '').toLowerCase().replace(/\s+/g, ' ').trim())
    .join('|');
  return sha256Hex(contact + '|' + text);
}

// ---------------------------------------------------------------------
// База: проверка, лог, бан
// ---------------------------------------------------------------------

async function securityCheck(client: ClientInfo, fingerprint: string | null): Promise<Check | null> {
  const { data, error } = await db.rpc('security_check', {
    p_ip: client.ip,
    p_subnet: client.subnet,
    p_fingerprint: fingerprint,
  });
  if (error || !data || typeof data !== 'object') {
    console.error('security_check failed — fallback to basic checks', error?.message ?? 'empty result');
    return null;
  }
  const raw = data as Partial<Check>;
  const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return {
    settings: raw.settings ?? null,
    ban: raw.ban ?? null,
    ip_events_10m: num(raw.ip_events_10m),
    ip_allowed_10m: num(raw.ip_allowed_10m),
    ip_allowed_15m: num(raw.ip_allowed_15m),
    ip_allowed_24h: num(raw.ip_allowed_24h),
    subnet_allowed_10m: num(raw.subnet_allowed_10m),
    subnet_allowed_15m: num(raw.subnet_allowed_15m),
    subnet_allowed_24h: num(raw.subnet_allowed_24h),
    ip_blocks_5m: num(raw.ip_blocks_5m),
    subnet_blocks_5m: num(raw.subnet_blocks_5m),
    duplicates_1h: num(raw.duplicates_1h),
    duplicates_24h: num(raw.duplicates_24h),
  };
}

async function writeLog(ctx: Ctx, status: Status, details: Record<string, unknown> = {}): Promise<void> {
  if (ctx.degraded) return;
  const { error } = await db.from('security_logs').insert({
    ip_address: ctx.client.ip,
    ip_subnet: ctx.client.subnet,
    country: ctx.client.country,
    user_agent: ctx.client.ua,
    endpoint: 'submit-booking',
    action_status: status,
    payload_fingerprint: ctx.fingerprint,
    details,
  });
  if (error) console.error('security_logs insert failed', error.message);
}

/** Атомарный бан через security_ban_ip. Адрес 'unknown' не баним никогда. */
async function banTarget(
  ctx: Ctx,
  target: string | null,
  reason: string,
  type: BanType,
  hours: number | null,
  escalate: boolean,
): Promise<BanResult | null> {
  if (ctx.degraded || !target || target === 'unknown') return null;
  const { data, error } = await db.rpc('security_ban_ip', {
    p_ip: target,
    p_reason: reason,
    p_ban_type: type,
    p_hours: hours,
    p_escalate: escalate,
  });
  if (error) {
    console.error('security_ban_ip failed', error.message);
    return null;
  }
  const row = (Array.isArray(data) ? data[0] : data) as
    | { out_ban_id: string; out_expires_at: string | null; out_repeat: boolean }
    | null
    | undefined;
  if (!row?.out_ban_id) return null;
  return { id: row.out_ban_id, expiresAt: row.out_expires_at ?? null, repeat: Boolean(row.out_repeat) };
}

function secondsUntil(iso: string | null): number | null {
  if (!iso) return null;
  return Math.max(1, Math.ceil((new Date(iso).getTime() - Date.now()) / 1000));
}

// ---------------------------------------------------------------------
// Telegram-алерт при всплеске блокировок
// ---------------------------------------------------------------------

const STATUS_LABEL: Record<Status, string> = {
  allowed: 'пропущена',
  rate_limited: 'rate limit',
  blocked_ip: 'забаненный IP',
  honeypot: 'honeypot',
  fast_submit: 'слишком быстро',
  duplicate_spam: 'дубль',
  turnstile_failed: 'Turnstile',
};

function isAlertPoint(n: number): boolean {
  return n === ALERT_THRESHOLD || (n > ALERT_THRESHOLD && (n - ALERT_THRESHOLD) % ALERT_EVERY === 0);
}

async function sendTelegram(text: string): Promise<void> {
  const res = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: TG_ADMIN_CHAT, text, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) console.error('telegram alert failed', res.status, await res.text());
}

function maybeAlert(ctx: Ctx, status: Status, extra: string | null): void {
  if (!ctx.settings.enable_telegram_alerts || !TG_TOKEN || !TG_ADMIN_CHAT || ctx.degraded) return;
  // Счётчики из security_check — до текущего запроса, поэтому +1
  const ipBlocks = ctx.check.ip_blocks_5m + 1;
  const subnetBlocks = ctx.client.subnet ? ctx.check.subnet_blocks_5m + 1 : 0;
  const scope = isAlertPoint(ipBlocks) ? 'ip' : isAlertPoint(subnetBlocks) ? 'subnet' : null;
  if (!scope) return;

  const count = scope === 'ip' ? ipBlocks : subnetBlocks;
  const who =
    scope === 'ip'
      ? `IP: ${ctx.client.ip}${ctx.client.subnet ? ` (подсеть ${ctx.client.subnet})` : ''}`
      : `Подсеть: ${ctx.client.subnet} (последний IP ${ctx.client.ip})`;
  const lines = [
    '🛡 always.media · Security Shield',
    `Всплеск блокировок: ${count} за 5 минут`,
    who,
    `Страна: ${ctx.client.country ?? '—'}`,
    `Последняя причина: ${STATUS_LABEL[status]}${extra ? ` · ${extra}` : ''}`,
    `Under Attack Mode: ${ctx.settings.under_attack_mode ? 'включён' : 'выключен'}`,
    'Подробности: /admin → Security',
  ];
  background(sendTelegram(lines.join('\n')));
}

/** Лог блокировки + алерт при необходимости. */
async function block(ctx: Ctx, status: Status, details: Record<string, unknown>, alertNote: string | null = null) {
  await writeLog(ctx, status, details);
  maybeAlert(ctx, status, alertNote);
}

// ---------------------------------------------------------------------
// Turnstile
// ---------------------------------------------------------------------

async function verifyTurnstile(token: string, ip: string): Promise<{ ok: boolean; unreachable: boolean; codes: string[] }> {
  if (!token) return { ok: false, unreachable: false, codes: ['missing-input-response'] };
  const form = new FormData();
  form.append('secret', TURNSTILE_SECRET);
  form.append('response', token);
  if (ip !== 'unknown') form.append('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json()) as { success?: boolean; 'error-codes'?: unknown };
    const codes = Array.isArray(data['error-codes']) ? data['error-codes'].map(String).slice(0, 5) : [];
    return { ok: data.success === true, unreachable: false, codes };
  } catch (e) {
    console.error('turnstile siteverify unreachable', e);
    return { ok: false, unreachable: true, codes: ['siteverify-unreachable'] };
  }
}

// ---------------------------------------------------------------------
// Основной конвейер
// ---------------------------------------------------------------------

async function handle(req: Request): Promise<Response> {
  const client = readClient(req);

  // Размер и формат тела — до любых обращений к базе
  if (Number(req.headers.get('content-length') ?? '0') > MAX_BODY_BYTES) return json({ error: 'invalid' }, 413);
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return json({ error: 'invalid' }, 413);
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return json({ error: 'invalid' }, 400);
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: 'invalid' }, 400);
  }

  const input = readInput(body);
  const fingerprint = await (fingerprintOf(input) ?? Promise.resolve(null));
  const check = await securityCheck(client, fingerprint);
  const ctx: Ctx = {
    client,
    check: check ?? EMPTY_CHECK,
    settings: { ...DEFAULT_SETTINGS, ...(check?.settings ?? {}) },
    fingerprint,
    degraded: check === null,
  };
  const s = ctx.settings;
  const attack = s.under_attack_mode;

  // ── Уровень 1. Бан-лист и флуд ──
  const ban = ctx.check.ban;
  if (ban) {
    const { error } = await db.rpc('security_register_hit', { p_ban_id: ban.id });
    if (error) console.error('security_register_hit failed', error.message);
    if (ctx.check.ip_blocks_5m < LOG_CAP_BANNED_5M) {
      await block(
        ctx,
        'blocked_ip',
        { ban_id: ban.id, matched: ban.ip_address, ban_type: ban.ban_type, expires_at: ban.expires_at },
        ban.ip_address === client.ip ? null : `бан подсети ${ban.ip_address}`,
      );
    }
    return json({ error: 'blocked' }, 403);
  }

  const floodLimit = attack ? FLOOD_EVENTS_10M_ATTACK : FLOOD_EVENTS_10M;
  if (ctx.check.ip_events_10m >= floodLimit) {
    const res = await banTarget(
      ctx,
      client.ip,
      `Флуд: ${ctx.check.ip_events_10m + 1} обращений за 10 минут`,
      'auto_flood',
      s.auto_ban_duration_hours,
      true,
    );
    await block(
      ctx,
      'rate_limited',
      {
        scope: 'ip',
        window: '10m',
        reason: 'flood',
        count: ctx.check.ip_events_10m + 1,
        limit: floodLimit,
        ban_id: res?.id ?? null,
        ban_expires_at: res?.expiresAt ?? null,
        repeat: res?.repeat ?? false,
      },
      'флуд → автобан',
    );
    return tooMany('rate_limited', res ? secondsUntil(res.expiresAt) : 600);
  }

  // ── Уровень 2. Ловушки для ботов ──
  if ((s.enable_honeypot || attack) && input.honeypot) {
    const res = await banTarget(
      ctx,
      client.ip,
      'Honeypot: заполнено скрытое поле company_website',
      'auto_honeypot',
      HONEYPOT_BAN_HOURS,
      false,
    );
    await block(ctx, 'honeypot', { ban_id: res?.id ?? null, ban_hours: HONEYPOT_BAN_HOURS }, 'IP забанен на 7 дней');
    // Бот должен думать, что всё получилось
    return json({ ok: true });
  }

  const minFill = attack ? MIN_FILL_MS_ATTACK : MIN_FILL_MS;
  if (!Number.isFinite(input.fillMs) || input.fillMs < minFill) {
    await block(ctx, 'fast_submit', {
      fill_ms: Number.isFinite(input.fillMs) ? Math.round(input.fillMs) : null,
      min_ms: minFill,
    });
    return tooMany('too_fast', 3);
  }

  if (TURNSTILE_SECRET) {
    const ts = await verifyTurnstile(input.turnstileToken, client.ip);
    // Cloudflare недоступен: в обычном режиме не теряем заявку, под атакой — блокируем
    if (!ts.ok && (!ts.unreachable || attack)) {
      await block(ctx, 'turnstile_failed', { codes: ts.codes });
      return json({ error: 'turnstile_failed' }, 403);
    }
  }

  const invalidField = validate(input);
  if (invalidField) return json({ error: 'invalid', field: invalidField }, 400);

  // ── Уровень 3. Дубли и rate limit ──
  const dupes = attack ? ctx.check.duplicates_24h : ctx.check.duplicates_1h;
  if (fingerprint && dupes > 0) {
    await block(ctx, 'duplicate_spam', { window: attack ? '24h' : '1h', previous: dupes });
    return json({ error: 'duplicate' }, 409);
  }

  const c = ctx.check;
  const ipBreach = attack
    ? c.ip_allowed_15m >= 1
      ? { window: '15m', count: c.ip_allowed_15m, limit: 1 }
      : c.ip_allowed_24h >= s.max_requests_per_24h
        ? { window: '24h', count: c.ip_allowed_24h, limit: s.max_requests_per_24h }
        : null
    : c.ip_allowed_10m >= s.max_requests_per_10m
      ? { window: '10m', count: c.ip_allowed_10m, limit: s.max_requests_per_10m }
      : c.ip_allowed_24h >= s.max_requests_per_24h
        ? { window: '24h', count: c.ip_allowed_24h, limit: s.max_requests_per_24h }
        : null;

  if (ipBreach && client.ip !== 'unknown') {
    const res = await banTarget(
      ctx,
      client.ip,
      `Rate limit: ${ipBreach.count + 1} заявок за ${ipBreach.window} (лимит ${ipBreach.limit})`,
      'auto_rate_limit',
      s.auto_ban_duration_hours,
      true,
    );
    await block(
      ctx,
      'rate_limited',
      {
        scope: 'ip',
        ...ipBreach,
        ban_id: res?.id ?? null,
        ban_expires_at: res?.expiresAt ?? null,
        repeat: res?.repeat ?? false,
      },
      res?.repeat ? 'повторно → бан навсегда' : 'автобан',
    );
    return tooMany('rate_limited', res ? secondsUntil(res.expiresAt) : ipBreach.window === '24h' ? 86400 : 600);
  }

  if (client.subnet) {
    if (attack && c.subnet_allowed_15m >= 1) {
      // Под атакой подсеть только притормаживаем: бан /24 на сутки задел бы живых людей за NAT
      await block(ctx, 'rate_limited', { scope: 'subnet', window: '15m', count: c.subnet_allowed_15m, limit: 1 });
      return tooMany('rate_limited', 900);
    }
    const subnetBreach = attack
      ? null
      : c.subnet_allowed_10m >= s.max_requests_per_10m * SUBNET_FACTOR
        ? { window: '10m', count: c.subnet_allowed_10m, limit: s.max_requests_per_10m * SUBNET_FACTOR }
        : c.subnet_allowed_24h >= s.max_requests_per_24h * SUBNET_FACTOR
          ? { window: '24h', count: c.subnet_allowed_24h, limit: s.max_requests_per_24h * SUBNET_FACTOR }
          : null;
    if (subnetBreach) {
      // Подсеть баним без эскалации до «навсегда» — за ней могут быть чужие люди
      const res = await banTarget(
        ctx,
        client.subnet,
        `Флуд с подсети: ${subnetBreach.count + 1} заявок за ${subnetBreach.window} (лимит ${subnetBreach.limit})`,
        'auto_flood',
        s.auto_ban_duration_hours,
        false,
      );
      await block(
        ctx,
        'rate_limited',
        { scope: 'subnet', ...subnetBreach, ban_id: res?.id ?? null, ban_expires_at: res?.expiresAt ?? null },
        `бан подсети ${client.subnet}`,
      );
      return tooMany('rate_limited', res ? secondsUntil(res.expiresAt) : 600);
    }
  }

  // ── Всё чисто: сохраняем заявку ──
  const leadId = crypto.randomUUID();
  const { error: insertError } = await db.from('leads').insert({
    id: leadId,
    name: input.name,
    contact: input.contact,
    city: input.city,
    plan: input.plan,
    message: input.message,
    source: input.source,
    user_agent: client.ua,
  });
  if (insertError) {
    console.error('leads insert failed', insertError.message);
    return json({ error: 'server' }, 500);
  }

  await writeLog(ctx, 'allowed', { lead_id: leadId, source: input.source, fill_ms: Math.round(input.fillMs) });

  // Уведомление о заявке — существующая функция notify-telegram (фоном)
  background(
    db.functions.invoke('notify-telegram', { body: { lead_id: leadId } }).then(({ error }) => {
      if (error) console.error('notify-telegram failed', error.message);
    }),
  );

  // Изредка чистим старые логи (храним 90 дней)
  if (!ctx.degraded && Math.random() < 0.005) {
    background(
      Promise.resolve(db.rpc('security_purge_logs', { p_keep_days: 90 })).then(({ error }) => {
        if (error) console.error('security_purge_logs failed', error.message);
      }),
    );
  }

  return json({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  if (!SUPABASE_URL || !SERVICE_KEY) {
    console.error('submit-booking: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set');
    return json({ error: 'server' }, 500);
  }
  try {
    return await handle(req);
  } catch (e) {
    console.error('submit-booking failed', e);
    return json({ error: 'server' }, 500);
  }
});
