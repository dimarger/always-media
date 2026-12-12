import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { errorMessage, requireSupabase } from '../lib/supabase';
import type { BanType, BlockedIp, SecurityLog, SecuritySettings, SecurityStats, SecurityStatus } from '../lib/types';
import { Card, Field, Notice, Toggle, formatDate } from './ui';

// ---------------------------------------------------------------------
// Справочники
// ---------------------------------------------------------------------

const STATUS_LABEL: Record<SecurityStatus, string> = {
  allowed: 'Пропущена',
  rate_limited: 'Rate limit',
  blocked_ip: 'Бан IP',
  honeypot: 'Honeypot',
  fast_submit: 'Слишком быстро',
  duplicate_spam: 'Дубль',
  turnstile_failed: 'Turnstile',
};

const BLOCK_STATUSES: SecurityStatus[] = ['rate_limited', 'blocked_ip', 'honeypot', 'fast_submit', 'duplicate_spam', 'turnstile_failed'];

const BAN_TYPE_LABEL: Record<BanType, string> = {
  auto_rate_limit: 'Авто · rate limit',
  auto_honeypot: 'Авто · honeypot',
  auto_flood: 'Авто · флуд',
  manual: 'Вручную',
};

type BanDuration = '24h' | '7d' | 'forever';
const BAN_DURATIONS: { id: BanDuration; label: string; hours: number | null }[] = [
  { id: '24h', label: '24 часа', hours: 24 },
  { id: '7d', label: '7 дней', hours: 24 * 7 },
  { id: 'forever', label: 'Навсегда', hours: null },
];

type LogFilter = 'all' | 'blocked' | SecurityStatus;
const LOG_TABS: { id: 'all' | 'blocked' | 'allowed'; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'blocked', label: 'Блокировки' },
  { id: 'allowed', label: 'Пропущено' },
];

type Period = '24h' | '7d';

const EDITABLE_KEYS = ['max_requests_per_10m', 'max_requests_per_24h', 'auto_ban_duration_hours', 'enable_honeypot', 'enable_telegram_alerts'] as const;
type EditableSettings = Pick<SecuritySettings, (typeof EDITABLE_KEYS)[number]>;

const NUMBER_LIMITS: { key: 'max_requests_per_10m' | 'max_requests_per_24h' | 'auto_ban_duration_hours'; label: string; min: number; max: number }[] = [
  { key: 'max_requests_per_10m', label: 'Заявок с IP за 10 минут', min: 1, max: 1000 },
  { key: 'max_requests_per_24h', label: 'Заявок с IP за 24 часа', min: 1, max: 10000 },
  { key: 'auto_ban_duration_hours', label: 'Автобан, часов', min: 1, max: 8760 },
];

// ---------------------------------------------------------------------
// IP: та же нормализация, что в supabase/functions/submit-booking — иначе ручной
// бан IPv6 или подсети не совпадёт с адресом, который видит функция.
// ---------------------------------------------------------------------

const IPV4_RE = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const HEXTET_RE = /^[0-9a-f]{1,4}$/;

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

function normalizeIp(raw: string): string | null {
  const ip = raw.trim().toLowerCase();
  if (IPV4_RE.test(ip)) return ip;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip);
  if (mapped && IPV4_RE.test(mapped[1])) return mapped[1];
  const v6 = expandIpv6(ip);
  return v6 ? v6.join(':') : null;
}

/** IP, a.b.c.0/24 или IPv6 /48 — в том же виде, в каком их пишет submit-booking. */
function normalizeBanTarget(raw: string): string | null {
  const parts = raw.trim().toLowerCase().split('/');
  if (parts.length > 2) return null;
  const ip = normalizeIp(parts[0]);
  if (!ip) return null;
  if (parts.length === 1) return ip;
  if (IPV4_RE.test(ip) && parts[1] === '24') return ip.split('.').slice(0, 3).join('.') + '.0/24';
  if (ip.includes(':') && parts[1] === '48') return ip.split(':').slice(0, 3).join(':') + '::/48';
  return null;
}

// ---------------------------------------------------------------------
// Форматирование
// ---------------------------------------------------------------------

const nf = (n: number) => n.toLocaleString('ru-RU');

function pct(part: number, total: number): string {
  if (!total) return '0%';
  const v = (part / total) * 100;
  return `${v > 0 && v < 10 ? v.toFixed(1) : Math.round(v)}%`;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function isBanActive(b: BlockedIp): boolean {
  return b.is_active && (!b.expires_at || new Date(b.expires_at).getTime() > Date.now());
}

function pickEditable(s: SecuritySettings): EditableSettings {
  return {
    max_requests_per_10m: s.max_requests_per_10m,
    max_requests_per_24h: s.max_requests_per_24h,
    auto_ban_duration_hours: s.auto_ban_duration_hours,
    enable_honeypot: s.enable_honeypot,
    enable_telegram_alerts: s.enable_telegram_alerts,
  };
}

const numValue = (n: number) => (Number.isFinite(n) ? n : '');

/** Если таблиц/функций нет — подсказываем, какую миграцию применить. */
function setupHint(message: string): string {
  return /security_|blocked_ips|schema cache|does not exist|PGRST20|42P01|42883/i.test(message)
    ? `${message}. Похоже, миграция Security Shield ещё не применена: выполните supabase/migrations/20261212_security_shield.sql (см. README).`
    : message;
}

function detail(d: Record<string, unknown> | null, key: string): string {
  const v = d?.[key];
  return v === null || v === undefined ? '' : String(v);
}

function describeLog(l: SecurityLog): string {
  const d = l.details;
  switch (l.action_status) {
    case 'allowed':
      return `заявка · ${detail(d, 'source') || 'site'}`;
    case 'fast_submit': {
      const ms = detail(d, 'fill_ms');
      return ms ? `${ms} мс при минимуме ${detail(d, 'min_ms')}` : 'без таймера формы';
    }
    case 'rate_limited': {
      const count = Number(detail(d, 'count'));
      const parts = [
        `${detail(d, 'scope') === 'subnet' ? 'подсеть' : 'IP'} · ${detail(d, 'window')}: ${Number.isFinite(count) ? count + 1 : '?'} при лимите ${detail(d, 'limit')}`,
      ];
      if (detail(d, 'reason') === 'flood') parts.push('флуд');
      if (detail(d, 'repeat') === 'true') parts.push('повторно → навсегда');
      return parts.join(' · ');
    }
    case 'blocked_ip':
      return `в бане · ${detail(d, 'matched') || '—'}`;
    case 'honeypot':
      return 'заполнено скрытое поле · бан 7 дней';
    case 'duplicate_spam':
      return `повтор заявки за ${detail(d, 'window') || '1h'}`;
    case 'turnstile_failed':
      return detail(d, 'codes').replace(/,/g, ', ') || 'проверка не пройдена';
    default:
      return 'неизвестное событие';
  }
}

// ---------------------------------------------------------------------
// Мелкие компоненты
// ---------------------------------------------------------------------

function Kpi({ label, value, sub, accent = false }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className="rounded-card border border-white/10 bg-white/[0.04] p-5">
      <div className="text-[13px] text-white/55">{label}</div>
      <div className={`mt-2 font-mono-brand text-3xl font-semibold tracking-[-.02em] ${accent ? 'text-signal' : 'text-white'}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-white/45">{sub}</div>}
    </div>
  );
}

function AttackSwitch({ on, disabled, onChange }: { on: boolean; disabled: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`flex w-full flex-wrap items-center justify-between gap-6 rounded-card border px-6 py-5 text-left transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-60 ${
        on ? 'border-signal bg-signal text-white' : 'border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]'
      }`}
    >
      <span className="min-w-0">
        <span className="block font-mono-brand text-[11px] uppercase tracking-[.24em] opacity-70">Under attack mode</span>
        <span className="mt-1 block text-2xl font-bold tracking-[-.02em]">{on ? 'Включён · строгий режим' : 'Выключен'}</span>
        <span className="mt-1 block text-sm opacity-75">1 заявка за 15 минут с IP и подсети · заполнение формы ≥ 4 с · дубли за 24 ч</span>
      </span>
      <span className={`relative h-9 w-16 shrink-0 rounded-full transition-colors ${on ? 'bg-white/30' : 'bg-white/15'}`}>
        <span className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow transition-all duration-300 ${on ? 'left-8' : 'left-1'}`} />
      </span>
    </button>
  );
}

function PeriodSwitch({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <div className="inline-flex rounded-pill bg-white/[0.06] p-1">
      {(['24h', '7d'] as const).map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          className={`rounded-pill px-3 py-1 font-mono-brand text-xs transition-colors ${value === p ? 'bg-white text-graphite' : 'text-white/60 hover:text-white'}`}
        >
          {p === '24h' ? '24 ч' : '7 д'}
        </button>
      ))}
    </div>
  );
}

/** Округление шкалы вверх до «красивого» чётного числа (середина — целая). */
function niceMax(v: number): number {
  const target = Math.max(4, v);
  const pow = 10 ** Math.floor(Math.log10(target));
  for (const m of [1, 2, 4, 6, 8, 10]) if (m * pow >= target && (m * pow) % 2 === 0) return m * pow;
  return 10 * pow;
}

function HourlyChart({ data }: { data: SecurityStats['hourly'] }) {
  const W = 720;
  const H = 200;
  const padL = 36;
  const padT = 8;
  const padB = 24;
  const innerW = W - padL;
  const innerH = H - padT - padB;
  const max = niceMax(Math.max(...data.map((d: { allowed: number; blocked: number }) => d.allowed + d.blocked), 0));
  const slot = innerW / data.length;
  const bw = Math.max(4, slot * 0.62);
  const base = padT + innerH;
  const y = (v: number) => base - (v / max) * innerH;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Запросы по часам за 24 часа: пропущено и заблокировано">
      {[0, max / 2, max].map((t) => (
        <g key={t}>
          <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,.08)" />
          <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="rgba(255,255,255,.45)" className="font-mono-brand">
            {nf(t)}
          </text>
        </g>
      ))}
      {data.map((d: { hour: string; allowed: number; blocked: number }, i: number) => {
        const x = padL + i * slot + (slot - bw) / 2;
        const hA = (d.allowed / max) * innerH;
        const hB = (d.blocked / max) * innerH;
        const label = new Date(d.hour).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
        return (
          <g key={d.hour}>
            <title>{`${label} — пропущено ${d.allowed}, заблокировано ${d.blocked}`}</title>
            <rect x={padL + i * slot} y={padT} width={slot} height={innerH} fill="transparent" />
            {hA > 0 && <rect x={x} y={base - hA} width={bw} height={hA} rx={2} fill="#F6F7F9" fillOpacity={0.85} />}
            {hB > 0 && <rect x={x} y={base - hA - hB} width={bw} height={hB} rx={2} fill="#F43B39" />}
            {i % 3 === 0 && (
              <text x={x + bw / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="rgba(255,255,255,.45)" className="font-mono-brand">
                {label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function Reasons({ counts }: { counts: Partial<Record<SecurityStatus, number>> }) {
  const rows = BLOCK_STATUSES.map((id) => ({ id, n: counts[id] ?? 0 }));
  const total = rows.reduce((sum, r) => sum + r.n, 0);
  return (
    <div className="grid gap-3">
      {rows.map((r) => (
        <div key={r.id}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-white/75">{STATUS_LABEL[r.id]}</span>
            <span className="font-mono-brand text-white">
              {nf(r.n)} <span className="text-white/40">· {pct(r.n, total)}</span>
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-signal transition-[width] duration-500" style={{ width: `${total ? (r.n / total) * 100 : 0}%` }} />
          </div>
        </div>
      ))}
      <div className="mt-1 border-t border-white/10 pt-3 text-sm text-white/55">
        Всего заблокировано: <b className="font-mono-brand text-white">{nf(total)}</b>
      </div>
    </div>
  );
}

function StatusTag({ status }: { status: SecurityStatus }) {
  const allowed = status === 'allowed';
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill px-2.5 py-1 text-xs font-semibold ${
        allowed ? 'bg-light text-ink-2' : 'bg-signal/10 text-signal'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${allowed ? 'bg-ink-3' : 'bg-signal'}`} />
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

// ---------------------------------------------------------------------
// Вкладка
// ---------------------------------------------------------------------

export default function SecurityTab() {
  const [stats, setStats] = useState<SecurityStats | null>(null);
  const [settings, setSettings] = useState<SecuritySettings | null>(null);
  const [draft, setDraft] = useState<EditableSettings | null>(null);
  const [bans, setBans] = useState<BlockedIp[]>([]);
  const [logs, setLogs] = useState<SecurityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>('24h');
  const [logFilter, setLogFilter] = useState<LogFilter>('all');
  const [ipQuery, setIpQuery] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [live, setLive] = useState(false);
  const [banInput, setBanInput] = useState('');
  const [banReason, setBanReason] = useState('');
  const [banDuration, setBanDuration] = useState<BanDuration>('24h');

  const loadOverview = useCallback(async () => {
    try {
      const sb = requireSupabase();
      const [st, se, bn] = await Promise.all([
        sb.rpc('security_stats'),
        sb.from('security_settings').select('*').eq('id', 1).maybeSingle(),
        sb.from('blocked_ips').select('*').order('created_at', { ascending: false }).limit(500),
      ]);
      const error = st.error ?? se.error ?? bn.error;
      if (error) throw error;
      const s = (se.data ?? null) as SecuritySettings | null;
      setStats((st.data ?? null) as SecurityStats | null);
      setSettings(s);
      setDraft((d) => d ?? (s ? pickEditable(s) : null));
      setBans((bn.data ?? []) as BlockedIp[]);
      setUpdatedAt(new Date());
      setErr(null);
    } catch (e) {
      setErr(setupHint(errorMessage(e)));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      let query = requireSupabase().from('security_logs').select('*');
      if (logFilter === 'blocked') query = query.neq('action_status', 'allowed');
      else if (logFilter !== 'all') query = query.eq('action_status', logFilter);
      const needle = ipQuery.trim().toLowerCase().replace(/[%_*\\\s]/g, '');
      if (needle.includes('/')) query = query.eq('ip_subnet', normalizeBanTarget(needle) ?? needle);
      else if (needle) query = query.ilike('ip_address', `%${needle}%`);
      const { data, error } = await query.order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      setLogs((data ?? []) as SecurityLog[]);
    } catch (e) {
      setErr(setupHint(errorMessage(e)));
    } finally {
      setLogsLoading(false);
    }
  }, [logFilter, ipQuery]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  // Журнал перезапрашиваем при смене фильтра (с небольшой задержкой для поиска по IP)
  useEffect(() => {
    const t = window.setTimeout(() => void loadLogs(), 250);
    return () => window.clearTimeout(t);
  }, [loadLogs]);

  useEffect(() => {
    if (!live) return;
    const t = window.setInterval(() => {
      void loadOverview();
      void loadLogs();
    }, 30_000);
    return () => window.clearInterval(t);
  }, [live, loadOverview, loadLogs]);

  async function run(key: string, action: () => Promise<void>, success: string) {
    setBusy(key);
    setOk(null);
    try {
      await action();
      setErr(null);
      setOk(success);
    } catch (e) {
      setErr(setupHint(errorMessage(e)));
    } finally {
      setBusy(null);
    }
  }

  async function updateSettings(patch: Partial<SecuritySettings>): Promise<SecuritySettings> {
    const { data, error } = await requireSupabase().from('security_settings').update(patch).eq('id', 1).select('*').maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Настройки не сохранены: нет прав или строка security_settings (id = 1) отсутствует.');
    const s = data as SecuritySettings;
    setSettings(s);
    return s;
  }

  function toggleAttack(next: boolean) {
    if (
      next &&
      !window.confirm(
        'Включить Under Attack Mode?\n\nС одного IP и подсети — 1 заявка за 15 минут, форма — не быстрее 4 секунд, дубли проверяются за 24 часа. Живые клиенты тоже могут упереться в лимит.',
      )
    ) {
      return;
    }
    void run(
      'attack',
      async () => {
        await updateSettings({ under_attack_mode: next });
      },
      next ? 'Under Attack Mode включён.' : 'Under Attack Mode выключен.',
    );
  }

  function saveSettings(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    void run(
      'settings',
      async () => {
        for (const f of NUMBER_LIMITS) {
          const v = draft[f.key];
          if (!Number.isInteger(v) || v < f.min || v > f.max) throw new Error(`«${f.label}»: целое число от ${f.min} до ${f.max}.`);
        }
        const s = await updateSettings(draft);
        setDraft(pickEditable(s));
      },
      'Настройки сохранены.',
    );
  }

  async function upsertBan(target: string, reason: string, hours: number | null) {
    const now = Date.now();
    const { error } = await requireSupabase()
      .from('blocked_ips')
      .upsert(
        {
          ip_address: target,
          reason: reason.trim().slice(0, 300) || null,
          ban_type: 'manual',
          expires_at: hours === null ? null : new Date(now + hours * 3_600_000).toISOString(),
          is_active: true,
          created_at: new Date(now).toISOString(),
        },
        { onConflict: 'ip_address' },
      );
    if (error) throw error;
    await loadOverview();
  }

  function submitBan(e: FormEvent) {
    e.preventDefault();
    const target = normalizeBanTarget(banInput);
    if (!target) {
      setOk(null);
      setErr('Некорректный адрес. Пример: 203.0.113.7 или 203.0.113.0/24 (IPv6 — адрес или подсеть /48).');
      return;
    }
    const d = BAN_DURATIONS.find((x) => x.id === banDuration) ?? BAN_DURATIONS[0];
    if (d.hours === null && !window.confirm(`Забанить ${target} навсегда?`)) return;
    void run(
      'ban',
      async () => {
        await upsertBan(target, banReason || 'Ручной бан', d.hours);
        setBanInput('');
        setBanReason('');
      },
      `${target} забанен: ${d.label.toLowerCase()}.`,
    );
  }

  function banFromLog(l: SecurityLog) {
    void run(`log:${l.id}`, () => upsertBan(l.ip_address, `Из журнала: ${STATUS_LABEL[l.action_status] ?? l.action_status}`, 24), `${l.ip_address} забанен на 24 часа.`);
  }

  function unban(b: BlockedIp) {
    void run(
      `unban:${b.id}`,
      async () => {
        const { error } = await requireSupabase().from('blocked_ips').update({ is_active: false }).eq('id', b.id);
        if (error) throw error;
        await loadOverview();
      },
      `${b.ip_address} разбанен.`,
    );
  }

  const activeBans = useMemo(() => bans.filter(isBanActive), [bans]);
  const activeTargets = useMemo(() => new Set(activeBans.map((b) => b.ip_address)), [activeBans]);
  const visibleBans = showInactive ? bans : activeBans;
  const dirty = Boolean(draft && settings && EDITABLE_KEYS.some((k) => draft[k] !== settings[k]));
  const attack = Boolean(settings?.under_attack_mode);
  const counts = (period === '24h' ? stats?.by_status_24h : stats?.by_status_7d) ?? {};

  const t24 = stats?.total_24h ?? 0;
  const b24 = stats?.blocked_24h ?? 0;
  const t7 = stats?.total_7d ?? 0;
  const b7 = stats?.blocked_7d ?? 0;
  const level = attack
    ? { label: 'Under Attack Mode', hint: 'Строгие лимиты включены для всех форм', dot: 'bg-signal animate-pulse' }
    : b24 >= 20 && b24 / Math.max(t24, 1) >= 0.5
      ? { label: 'Повышенная активность', hint: 'За сутки заблокировано больше половины запросов', dot: 'bg-signal' }
      : { label: 'Защита активна', hint: 'Антиспам, анти-флуд и бан-лист работают в обычном режиме', dot: 'bg-white/80' };

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-[-.03em]">Security</h1>
          <p className="mt-1 text-sm text-ink-3">Защита форм заявок от спама и флуда · Edge Function submit-booking</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Toggle checked={live} onChange={setLive} label="Автообновление · 30 с" />
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              void loadOverview();
              void loadLogs();
            }}
          >
            Обновить
          </button>
        </div>
      </div>

      {err && <Notice tone="error">{err}</Notice>}
      {ok && <Notice tone="ok">{ok}</Notice>}

      {/* ── Пульт: статус, KPI, Under Attack Mode, график ── */}
      <section className="grid gap-6 rounded-panel bg-dark p-6 text-white md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="font-mono-brand text-[11px] uppercase tracking-[.24em] text-white/45">Security Shield</div>
            <div className="mt-2 flex items-center gap-3">
              <span className={`h-2.5 w-2.5 rounded-full ${level.dot}`} />
              <span className="text-2xl font-bold tracking-[-.02em]">{level.label}</span>
            </div>
            <p className="mt-1 text-sm text-white/55">{level.hint}</p>
          </div>
          <div className="font-mono-brand text-xs text-white/40">
            {updatedAt ? `обновлено ${updatedAt.toLocaleTimeString('ru-RU')}` : loading ? 'загрузка…' : ''}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Запросов · 24 ч" value={nf(t24)} sub={`за 7 дней: ${nf(t7)}`} />
          <Kpi label="Заблокировано · 24 ч" value={nf(b24)} sub={`${pct(b24, t24)} всех запросов`} accent={b24 > 0} />
          <Kpi label="Заблокировано · 7 дней" value={nf(b7)} sub={`${pct(b7, t7)} всех запросов`} />
          <Kpi label="Активных банов" value={nf(stats?.active_bans ?? activeBans.length)} sub="IP и подсети" />
        </div>

        <AttackSwitch on={attack} disabled={!settings || busy === 'attack'} onChange={toggleAttack} />

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Запросы по часам · 24 ч</h2>
              <div className="flex items-center gap-4 text-xs text-white/60">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-light" />
                  Пропущено
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-signal" />
                  Заблокировано
                </span>
              </div>
            </div>
            {stats?.hourly?.length ? (
              <HourlyChart data={stats.hourly} />
            ) : (
              <div className="grid h-40 place-items-center text-sm text-white/40">{loading ? 'Загрузка…' : 'Нет данных'}</div>
            )}
          </div>
          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Причины</h2>
              <PeriodSwitch value={period} onChange={setPeriod} />
            </div>
            <Reasons counts={counts} />
          </div>
        </div>
      </section>

      {/* ── Бан-лист ── */}
      <Card className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">
            Заблокированные IP <span className="font-mono-brand text-base font-normal text-ink-3">· {activeBans.length}</span>
          </h2>
          <Toggle checked={showInactive} onChange={setShowInactive} label="Показывать снятые и истёкшие" />
        </div>

        <form onSubmit={submitBan} className="grid gap-3 rounded-xl bg-light p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto_auto] lg:items-end">
          <Field label="IP или подсеть">
            <input className="input input-sm font-mono-brand" placeholder="203.0.113.7 или 203.0.113.0/24" value={banInput} onChange={(e) => setBanInput(e.target.value)} />
          </Field>
          <Field label="Причина">
            <input className="input input-sm" placeholder="Например: спам в WhatsApp" maxLength={300} value={banReason} onChange={(e) => setBanReason(e.target.value)} />
          </Field>
          <div className="grid gap-1.5">
            <span className="text-[13px] font-semibold text-ink-2">Срок</span>
            <div className="seg bg-white">
              {BAN_DURATIONS.map((d) => (
                <button key={d.id} type="button" className={banDuration === d.id ? 'on !bg-graphite !text-white' : ''} onClick={() => setBanDuration(d.id)}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <button type="submit" className="btn btn-dark h-[46px]" disabled={busy === 'ban' || !banInput.trim()}>
            Забанить
          </button>
        </form>

        {visibleBans.length === 0 ? (
          <Notice>{loading ? 'Загрузка…' : showInactive ? 'Банов ещё не было.' : 'Активных банов нет.'}</Notice>
        ) : (
          <div className="-mx-6 overflow-x-auto px-6">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="text-xs uppercase tracking-[.08em] text-ink-3">
                <tr className="border-b border-line-2">
                  <th className="py-2 pr-4 font-semibold">IP / подсеть</th>
                  <th className="py-2 pr-4 font-semibold">Тип</th>
                  <th className="py-2 pr-4 font-semibold">Причина</th>
                  <th className="py-2 pr-4 text-right font-semibold">Попыток</th>
                  <th className="py-2 pr-4 font-semibold">Забанен</th>
                  <th className="py-2 pr-4 font-semibold">До</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {visibleBans.map((b) => {
                  const active = isBanActive(b);
                  return (
                    <tr key={b.id} className={`border-b border-line-2 align-top last:border-0 ${active ? '' : 'text-ink-3'}`}>
                      <td className="py-3 pr-4 font-mono-brand">{b.ip_address}</td>
                      <td className="whitespace-nowrap py-3 pr-4">{BAN_TYPE_LABEL[b.ban_type] ?? b.ban_type}</td>
                      <td className="max-w-[300px] py-3 pr-4">
                        <span className="line-clamp-2" title={b.reason ?? ''}>
                          {b.reason || '—'}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono-brand">{nf(b.attempts_blocked)}</td>
                      <td className="whitespace-nowrap py-3 pr-4">{formatDate(b.created_at)}</td>
                      <td className="whitespace-nowrap py-3 pr-4">
                        {!b.is_active ? 'снят' : !b.expires_at ? <b className="text-signal">навсегда</b> : active ? formatDate(b.expires_at) : 'истёк'}
                      </td>
                      <td className="py-3 text-right">
                        {active && (
                          <button className="btn btn-ghost btn-sm text-signal" disabled={busy === `unban:${b.id}`} onClick={() => unban(b)}>
                            Разбанить
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="note">Разбан снимает блокировку сразу. Если адрес снова превысит лимиты, автобан станет бессрочным.</p>
      </Card>

      {/* ── Журнал ── */}
      <Card className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Журнал запросов</h2>
          <span className="text-sm text-ink-3">последние 100 · хранятся 90 дней</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="seg">
            {LOG_TABS.map((t) => {
              const on = t.id === 'blocked' ? logFilter === 'blocked' || BLOCK_STATUSES.includes(logFilter as SecurityStatus) : logFilter === t.id;
              return (
                <button key={t.id} type="button" className={on ? 'on !bg-graphite !text-white' : ''} onClick={() => setLogFilter(t.id)}>
                  {t.label}
                </button>
              );
            })}
          </div>
          <select
            className="input input-sm w-auto"
            value={BLOCK_STATUSES.includes(logFilter as SecurityStatus) ? logFilter : ''}
            onChange={(e) => setLogFilter((e.target.value || 'blocked') as LogFilter)}
            aria-label="Причина блокировки"
          >
            <option value="">Любая причина</option>
            {BLOCK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
          <input className="input input-sm max-w-xs font-mono-brand" placeholder="Поиск по IP или /24" value={ipQuery} onChange={(e) => setIpQuery(e.target.value)} />
          {ipQuery && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setIpQuery('')}>
              Сбросить
            </button>
          )}
          {logsLoading && <span className="text-sm text-ink-3">Загрузка…</span>}
        </div>

        {!logsLoading && logs.length === 0 ? (
          <Notice>Записей нет.</Notice>
        ) : (
          <div className="-mx-6 overflow-x-auto px-6">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="text-xs uppercase tracking-[.08em] text-ink-3">
                <tr className="border-b border-line-2">
                  <th className="py-2 pr-4 font-semibold">Время</th>
                  <th className="py-2 pr-4 font-semibold">IP</th>
                  <th className="py-2 pr-4 font-semibold">Страна</th>
                  <th className="py-2 pr-4 font-semibold">Статус</th>
                  <th className="py-2 pr-4 font-semibold">Детали</th>
                  <th className="py-2 pr-4 font-semibold">User-Agent</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => {
                  const banned = activeTargets.has(l.ip_address) || (l.ip_subnet !== null && activeTargets.has(l.ip_subnet));
                  return (
                    <tr key={l.id} className="border-b border-line-2 align-top last:border-0">
                      <td className="whitespace-nowrap py-3 pr-4 font-mono-brand text-xs text-ink-2">{formatTime(l.created_at)}</td>
                      <td className="py-3 pr-4">
                        <button type="button" className="text-left font-mono-brand hover:text-signal" title="Показать все запросы с этого IP" onClick={() => setIpQuery(l.ip_address)}>
                          {l.ip_address}
                        </button>
                        {l.ip_subnet && (
                          <button
                            type="button"
                            className="block text-left font-mono-brand text-xs text-ink-3 hover:text-signal"
                            title="Показать всю подсеть"
                            onClick={() => setIpQuery(l.ip_subnet ?? '')}
                          >
                            {l.ip_subnet}
                          </button>
                        )}
                      </td>
                      <td className="py-3 pr-4 font-mono-brand text-xs">{l.country ?? '—'}</td>
                      <td className="py-3 pr-4">
                        <StatusTag status={l.action_status} />
                      </td>
                      <td className="py-3 pr-4 text-ink-2">{describeLog(l)}</td>
                      <td className="max-w-[240px] py-3 pr-4 text-xs text-ink-3">
                        <span className="line-clamp-2 break-all" title={l.user_agent ?? ''}>
                          {l.user_agent ?? '—'}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {banned ? (
                          <span className="whitespace-nowrap text-xs font-semibold text-signal">в бане</span>
                        ) : l.ip_address !== 'unknown' ? (
                          <button className="btn btn-ghost btn-sm whitespace-nowrap" disabled={busy === `log:${l.id}`} onClick={() => banFromLog(l)}>
                            Бан 24 ч
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ── Настройки ── */}
      <Card>
        <form onSubmit={saveSettings} className="grid gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Настройки защиты</h2>
            {settings?.updated_at && <span className="text-sm text-ink-3">изменено {formatDate(settings.updated_at)}</span>}
          </div>
          {draft ? (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                <Field label="Заявок с IP за 10 минут" hint="Для подсети /24 лимит ×3">
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    className="input input-sm font-mono-brand"
                    value={numValue(draft.max_requests_per_10m)}
                    onChange={(e) => setDraft({ ...draft, max_requests_per_10m: e.target.valueAsNumber })}
                  />
                </Field>
                <Field label="Заявок с IP за 24 часа" hint="Для подсети /24 лимит ×3">
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    className="input input-sm font-mono-brand"
                    value={numValue(draft.max_requests_per_24h)}
                    onChange={(e) => setDraft({ ...draft, max_requests_per_24h: e.target.valueAsNumber })}
                  />
                </Field>
                <Field label="Автобан, часов" hint="Повторное нарушение с того же IP — бан навсегда">
                  <input
                    type="number"
                    min={1}
                    max={8760}
                    className="input input-sm font-mono-brand"
                    value={numValue(draft.auto_ban_duration_hours)}
                    onChange={(e) => setDraft({ ...draft, auto_ban_duration_hours: e.target.valueAsNumber })}
                  />
                </Field>
              </div>
              <div className="flex flex-wrap gap-x-8 gap-y-3">
                <Toggle checked={draft.enable_honeypot} onChange={(v) => setDraft({ ...draft, enable_honeypot: v })} label="Honeypot-ловушка · бан бота на 7 дней" />
                <Toggle
                  checked={draft.enable_telegram_alerts}
                  onChange={(v) => setDraft({ ...draft, enable_telegram_alerts: v })}
                  label="Telegram-алерт · 5+ блокировок за 5 минут"
                />
              </div>
              <div className="grid gap-2 rounded-xl bg-light p-4 text-sm text-ink-2 md:grid-cols-3">
                <p>
                  <b className="font-mono-brand text-signal">01</b> Бан-лист IP и подсетей → 403. Флуд (20+ обращений за 10 минут) → автобан.
                </p>
                <p>
                  <b className="font-mono-brand text-signal">02</b> Honeypot, заполнение формы быстрее 2,5 с, Cloudflare Turnstile (если подключён).
                </p>
                <p>
                  <b className="font-mono-brand text-signal">03</b> Дубли за 1 час и лимиты сверху → автобан и 429 с Retry-After.
                </p>
              </div>
              <p className="note">
                Алертам нужны секреты функции <code>TELEGRAM_BOT_TOKEN</code> и <code>TELEGRAM_ADMIN_CHAT_ID</code> (или <code>TELEGRAM_CHAT_ID</code>). Turnstile
                включается ключами <code>VITE_TURNSTILE_SITE_KEY</code> + <code>TURNSTILE_SECRET_KEY</code> — см. README.
              </p>
              <div className="flex items-center gap-3">
                <button type="submit" className="btn btn-dark btn-sm" disabled={!dirty || busy === 'settings'}>
                  {busy === 'settings' ? 'Сохраняю…' : 'Сохранить'}
                </button>
                {dirty && settings && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDraft(pickEditable(settings))}>
                    Отменить
                  </button>
                )}
              </div>
            </>
          ) : (
            <Notice>{loading ? 'Загрузка…' : 'Настройки недоступны.'}</Notice>
          )}
        </form>
      </Card>
    </div>
  );
}
