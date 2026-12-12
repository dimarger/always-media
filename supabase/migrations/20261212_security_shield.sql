-- =====================================================================
-- always.media · Security Shield (anti-spam / anti-flood / L7)
-- Миграция 20261212. Идемпотентная: повторный запуск ничего не ломает.
--
-- Применение: Supabase → SQL Editor → вставить файл целиком → Run
--         или: supabase db push (проект привязан через supabase link).
-- Требует supabase/schema.sql (таблицы leads, admin_users, функции is_admin,
-- set_updated_at).
--
-- ПОРЯДОК: сначала задеплойте Edge Function submit-booking, потом применяйте
-- эту миграцию: после неё anon больше НЕ может писать в leads напрямую.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. leads: закрываем прямой INSERT для anon и authenticated.
--    Заявки пишет ТОЛЬКО Edge Function submit-booking под service_role
--    (service_role идёт мимо RLS). Чтение / правка / удаление —
--    по-прежнему только админ (политики из schema.sql).
-- ---------------------------------------------------------------------
drop policy if exists "leads: public insert" on public.leads;
revoke insert on public.leads from anon;
revoke insert on public.leads from authenticated;
revoke insert on public.leads from public;

-- ---------------------------------------------------------------------
-- 2. security_logs — журнал всех обращений к submit-booking
-- ---------------------------------------------------------------------
create table if not exists public.security_logs (
  id                  uuid primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),
  ip_address          text not null default 'unknown' check (char_length(ip_address) <= 64),
  ip_subnet           text check (char_length(ip_subnet) <= 64),            -- IPv4 /24, IPv6 /48
  country             text check (char_length(country) <= 8),               -- cf-ipcountry
  user_agent          text check (char_length(user_agent) <= 400),
  endpoint            text not null default 'submit-booking' check (char_length(endpoint) <= 80),
  action_status       text not null check (action_status in (
                        'allowed', 'rate_limited', 'blocked_ip', 'honeypot',
                        'fast_submit', 'duplicate_spam', 'turnstile_failed')),
  payload_fingerprint text check (payload_fingerprint ~ '^[0-9a-f]{64}$'),    -- SHA-256 контакт+сообщение
  details             jsonb not null default '{}'::jsonb
);

create index if not exists security_logs_ip_created_idx     on public.security_logs (ip_address, created_at desc);
create index if not exists security_logs_status_created_idx on public.security_logs (action_status, created_at desc);
create index if not exists security_logs_subnet_created_idx on public.security_logs (ip_subnet, created_at desc);
create index if not exists security_logs_created_idx        on public.security_logs (created_at desc);
create index if not exists security_logs_fp_created_idx     on public.security_logs (payload_fingerprint, created_at desc)
  where payload_fingerprint is not null;

-- ---------------------------------------------------------------------
-- 3. blocked_ips — баны (IP или подсеть в виде 1.2.3.0/24). expires_at NULL = навсегда
-- ---------------------------------------------------------------------
create table if not exists public.blocked_ips (
  id               uuid primary key default gen_random_uuid(),
  ip_address       text not null unique check (char_length(ip_address) between 2 and 64),
  reason           text check (char_length(reason) <= 300),
  ban_type         text not null default 'manual'
                   check (ban_type in ('auto_rate_limit', 'auto_honeypot', 'auto_flood', 'manual')),
  attempts_blocked integer not null default 0,
  created_at       timestamptz not null default now(),
  expires_at       timestamptz,
  is_active        boolean not null default true
);

create index if not exists blocked_ips_active_idx on public.blocked_ips (is_active, expires_at);

-- ---------------------------------------------------------------------
-- 4. security_settings — одна строка id = 1
-- ---------------------------------------------------------------------
create table if not exists public.security_settings (
  id                      integer primary key default 1 check (id = 1),
  max_requests_per_10m    integer not null default 3  check (max_requests_per_10m between 1 and 1000),
  max_requests_per_24h    integer not null default 10 check (max_requests_per_24h between 1 and 10000),
  auto_ban_duration_hours integer not null default 24 check (auto_ban_duration_hours between 1 and 8760),
  enable_honeypot         boolean not null default true,
  under_attack_mode       boolean not null default false,  -- 1 заявка / 15 мин + строгие фильтры
  enable_telegram_alerts  boolean not null default true,
  updated_at              timestamptz not null default now()
);

insert into public.security_settings (id) values (1) on conflict (id) do nothing;

drop trigger if exists security_settings_updated_at on public.security_settings;
create trigger security_settings_updated_at
  before update on public.security_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 5. RLS: читать и менять — только админ (authenticated + is_admin()).
--    anon не имеет никаких прав. service_role (Edge Function) идёт мимо RLS.
-- ---------------------------------------------------------------------
alter table public.security_logs     enable row level security;
alter table public.blocked_ips       enable row level security;
alter table public.security_settings enable row level security;

revoke all on public.security_logs, public.blocked_ips, public.security_settings from anon;
revoke all on public.security_logs, public.blocked_ips, public.security_settings from public;
revoke all on public.security_logs, public.blocked_ips, public.security_settings from authenticated;

grant select, delete                 on public.security_logs     to authenticated;
grant select, insert, update, delete on public.blocked_ips       to authenticated;
grant select, update                 on public.security_settings to authenticated;
grant all on public.security_logs, public.blocked_ips, public.security_settings to service_role;

drop policy if exists "security_logs: admin all" on public.security_logs;
create policy "security_logs: admin all" on public.security_logs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "blocked_ips: admin all" on public.blocked_ips;
create policy "blocked_ips: admin all" on public.blocked_ips
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "security_settings: admin all" on public.security_settings;
create policy "security_settings: admin all" on public.security_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 6. security_check — один запрос на всё, что нужно submit-booking:
--    настройки, активный бан (IP или подсеть), скользящие окна, дубли.
--    Только для service_role.
-- ---------------------------------------------------------------------
create or replace function public.security_check(p_ip text, p_subnet text, p_fingerprint text)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'settings', (select to_jsonb(s) from public.security_settings s where s.id = 1),
    'ban', (
      select to_jsonb(b) from public.blocked_ips b
      where b.ip_address in (p_ip, p_subnet)
        and b.is_active
        and (b.expires_at is null or b.expires_at > now())
      order by b.expires_at desc nulls first
      limit 1
    ),
    'ip_events_10m',      (select count(*) from public.security_logs where ip_address = p_ip and created_at > now() - interval '10 minutes'),
    'ip_allowed_10m',     (select count(*) from public.security_logs where ip_address = p_ip and action_status = 'allowed' and created_at > now() - interval '10 minutes'),
    'ip_allowed_15m',     (select count(*) from public.security_logs where ip_address = p_ip and action_status = 'allowed' and created_at > now() - interval '15 minutes'),
    'ip_allowed_24h',     (select count(*) from public.security_logs where ip_address = p_ip and action_status = 'allowed' and created_at > now() - interval '24 hours'),
    'subnet_allowed_10m', (select count(*) from public.security_logs where ip_subnet = p_subnet and action_status = 'allowed' and created_at > now() - interval '10 minutes'),
    'subnet_allowed_15m', (select count(*) from public.security_logs where ip_subnet = p_subnet and action_status = 'allowed' and created_at > now() - interval '15 minutes'),
    'subnet_allowed_24h', (select count(*) from public.security_logs where ip_subnet = p_subnet and action_status = 'allowed' and created_at > now() - interval '24 hours'),
    'ip_blocks_5m',       (select count(*) from public.security_logs where ip_address = p_ip and action_status <> 'allowed' and created_at > now() - interval '5 minutes'),
    'subnet_blocks_5m',   (select count(*) from public.security_logs where ip_subnet = p_subnet and action_status <> 'allowed' and created_at > now() - interval '5 minutes'),
    'duplicates_1h',      (select count(*) from public.security_logs where p_fingerprint is not null and payload_fingerprint = p_fingerprint and action_status = 'allowed' and created_at > now() - interval '1 hour'),
    'duplicates_24h',     (select count(*) from public.security_logs where p_fingerprint is not null and payload_fingerprint = p_fingerprint and action_status = 'allowed' and created_at > now() - interval '24 hours')
  );
$$;

-- ---------------------------------------------------------------------
-- 7. security_ban_ip — атомарный автобан с эскалацией:
--    первое нарушение → бан на p_hours, повторное (после истёкшего или
--    снятого бана) → навсегда. Если IP уже в активном бане (гонка
--    параллельных запросов) — ничего не меняем. Только для service_role.
-- ---------------------------------------------------------------------
create or replace function public.security_ban_ip(
  p_ip       text,
  p_reason   text,
  p_ban_type text,
  p_hours    integer,
  p_escalate boolean default true
)
returns table (out_ban_id uuid, out_expires_at timestamptz, out_repeat boolean)
language plpgsql
set search_path = public
as $$
declare
  v_row     public.blocked_ips%rowtype;
  v_expires timestamptz := case when p_hours is null then null else now() + make_interval(hours => p_hours) end;
  v_id      uuid;
begin
  select * into v_row from public.blocked_ips b where b.ip_address = p_ip for update;

  if found then
    if v_row.is_active and (v_row.expires_at is null or v_row.expires_at > now()) then
      return query select v_row.id, v_row.expires_at, false;
      return;
    end if;
    if p_escalate then
      v_expires := null;
    end if;
    update public.blocked_ips b
       set reason     = left(p_reason, 300),
           ban_type   = p_ban_type,
           expires_at = v_expires,
           is_active  = true,
           created_at = now()
     where b.id = v_row.id;
    return query select v_row.id, v_expires, true;
    return;
  end if;

  insert into public.blocked_ips as b (ip_address, reason, ban_type, expires_at, is_active)
  values (p_ip, left(p_reason, 300), p_ban_type, v_expires, true)
  on conflict (ip_address) do update
    set reason = excluded.reason, ban_type = excluded.ban_type, expires_at = excluded.expires_at,
        is_active = true, created_at = now()
  returning b.id into v_id;
  return query select v_id, v_expires, false;
end;
$$;

-- Счётчик попыток из-под бана (атомарно). Только для service_role.
create or replace function public.security_register_hit(p_ban_id uuid)
returns void
language sql
set search_path = public
as $$
  update public.blocked_ips set attempts_blocked = attempts_blocked + 1 where id = p_ban_id;
$$;

-- Очистка старых логов (submit-booking зовёт её изредка, ~0.5% запросов).
create or replace function public.security_purge_logs(p_keep_days integer default 90)
returns integer
language sql
set search_path = public
as $$
  with d as (
    delete from public.security_logs
    where created_at < now() - make_interval(days => greatest(p_keep_days, 7))
    returning 1
  )
  select count(*)::integer from d;
$$;

-- ---------------------------------------------------------------------
-- 8. security_stats — агрегаты для вкладки Security (KPI, почасовой график,
--    причины блокировок). SECURITY INVOKER: RLS отдаёт строки только админу.
-- ---------------------------------------------------------------------
create or replace function public.security_stats()
returns jsonb
language sql
stable
set search_path = public
as $$
  with recent as (
    select action_status, created_at
    from public.security_logs
    where created_at > now() - interval '7 days'
  ),
  hours as (
    select generate_series(
      date_trunc('hour', now()) - interval '23 hours',
      date_trunc('hour', now()),
      interval '1 hour'
    ) as h
  ),
  hourly as (
    select date_trunc('hour', created_at) as h,
           count(*) filter (where action_status = 'allowed')  as allowed,
           count(*) filter (where action_status <> 'allowed') as blocked
    from recent
    where created_at >= date_trunc('hour', now()) - interval '23 hours'
    group by 1
  )
  select jsonb_build_object(
    'total_24h',   (select count(*) from recent where created_at > now() - interval '24 hours'),
    'blocked_24h', (select count(*) from recent where created_at > now() - interval '24 hours' and action_status <> 'allowed'),
    'total_7d',    (select count(*) from recent),
    'blocked_7d',  (select count(*) from recent where action_status <> 'allowed'),
    'active_bans', (select count(*) from public.blocked_ips where is_active and (expires_at is null or expires_at > now())),
    'by_status_24h', coalesce((
      select jsonb_object_agg(action_status, n)
      from (select action_status, count(*) as n from recent
            where created_at > now() - interval '24 hours' group by action_status) s
    ), '{}'::jsonb),
    'by_status_7d', coalesce((
      select jsonb_object_agg(action_status, n)
      from (select action_status, count(*) as n from recent group by action_status) s
    ), '{}'::jsonb),
    'hourly', (
      select jsonb_agg(jsonb_build_object(
               'hour', hours.h,
               'allowed', coalesce(hourly.allowed, 0),
               'blocked', coalesce(hourly.blocked, 0)) order by hours.h)
      from hours left join hourly on hourly.h = hours.h
    )
  );
$$;

-- Права на функции: служебные — только service_role, статистика — ещё и authenticated
-- (не-админ получит нули: RLS скроет строки).
revoke all on function public.security_check(text, text, text)                         from public, anon, authenticated;
revoke all on function public.security_ban_ip(text, text, text, integer, boolean)      from public, anon, authenticated;
revoke all on function public.security_register_hit(uuid)                              from public, anon, authenticated;
revoke all on function public.security_purge_logs(integer)                             from public, anon, authenticated;
revoke all on function public.security_stats()                                         from public, anon;

grant execute on function public.security_check(text, text, text)                    to service_role;
grant execute on function public.security_ban_ip(text, text, text, integer, boolean) to service_role;
grant execute on function public.security_register_hit(uuid)                         to service_role;
grant execute on function public.security_purge_logs(integer)                        to service_role;
grant execute on function public.security_stats()                                    to authenticated, service_role;
