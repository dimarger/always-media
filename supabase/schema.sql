-- =====================================================================
-- always.media · Supabase schema
-- Выполнить целиком в Supabase → SQL Editor. Скрипт идемпотентный:
-- повторный запуск не ломает данные и не дублирует стартовые записи.
--
-- Все отсутствующие в брендинг.html данные (ссылки на ролики, цены,
-- контакты, описания) засеяны заглушкой '[Заполнить в /admin]'.
--
-- Security Shield (антиспам/антифлуд форм + вкладка Security в /admin):
-- после этого файла выполните migrations/20261212_security_shield.sql.
-- Заявки создаёт только Edge Function submit-booking (service_role),
-- прямой INSERT в leads с anon-ключа закрыт.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Администраторы. Только пользователи из этой таблицы могут менять
-- контент и видеть заявки. Добавляются вручную (см. README).
-- ---------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- site_settings — единственная строка (id = 1) с настройками бренда.
-- Номера логотипов 01/03/06/10 → пара «версия + шрифт» (logo_variants).
-- Версии и шрифты — только из брендинг.html:
--   версии: stop (Full stop) · idot (i-dot) · prop (Propeller)
--   шрифты: krona (Krona One) · prompt (Prompt Italic) · titillium · fraunces
-- Стартовое соответствие номеров — допущение (сетка «шрифт × версия»),
-- меняется в /admin → Настройки бренда.
-- ---------------------------------------------------------------------
create table if not exists public.site_settings (
  id                  smallint primary key default 1 check (id = 1),
  active_logo         text not null default '01' check (active_logo in ('01', '03', '06', '10')),
  logo_variants       jsonb not null default '{
    "01": {"version": "stop", "font": "krona"},
    "03": {"version": "prop", "font": "krona"},
    "06": {"version": "prop", "font": "prompt"},
    "10": {"version": "stop", "font": "fraunces"}
  }'::jsonb,
  logo_case           text not null default 'lower' check (logo_case in ('lower', 'upper')),
  hebrew_font         text not null default 'Heebo'
                      check (hebrew_font in ('Heebo', 'Assistant', 'Rubik', 'Noto Sans Hebrew', 'Frank Ruhl Libre')),
  hero_title          text not null default 'Modest words. Spectacular footage.',
  hero_subtitle       text not null default 'One flight through your project. No cuts.',
  hero_cta_label      text not null default 'Book your flight',
  hero_video_url      text not null default '[Заполнить в /admin]',
  hero_poster_url     text not null default '[Заполнить в /admin]',
  onetake_title       text not null default 'One take.',
  onetake_text        text not null default 'The signature. Start to finish, one flight.',
  showreel_url        text not null default '[Заполнить в /admin]',
  showreel_poster_url text not null default '[Заполнить в /admin]',
  contact_whatsapp    text not null default '[Заполнить в /admin]',
  contact_phone       text not null default '[Заполнить в /admin]',
  contact_email       text not null default '[Заполнить в /admin]',
  contact_instagram   text not null default '[Заполнить в /admin]',
  city                text not null default 'Haifa',
  updated_at          timestamptz not null default now()
);

drop trigger if exists trg_site_settings_updated on public.site_settings;
create trigger trg_site_settings_updated before update on public.site_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- projects — ролики / кейсы (раздел Departures = New work).
-- video_source: 'upload' (файл в Storage) или 'link' (YouTube/Vimeo/mp4).
-- ---------------------------------------------------------------------
create table if not exists public.projects (
  id           uuid primary key default gen_random_uuid(),
  title        text not null default '[Заполнить в /admin]',
  client       text not null default '',
  category     text not null default '',
  description  text not null default '',
  video_source text not null default 'link' check (video_source in ('upload', 'link')),
  video_url    text not null default '',
  poster_url   text not null default '',
  is_published boolean not null default false,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists projects_sort_idx on public.projects (sort_order);

drop trigger if exists trg_projects_updated on public.projects;
create trigger trg_projects_updated before update on public.projects
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- packages — пакеты (Flight plan = The package).
-- Названия из брендинг.html: Film · Film + Page · Full package (+ Campaign).
-- Цены намеренно не показаны в брендбуке («round 2 not approved») → заглушка.
-- ---------------------------------------------------------------------
create table if not exists public.packages (
  id           uuid primary key default gen_random_uuid(),
  code         text unique,
  name         text not null,
  subtitle     text not null default '',
  description  text not null default '',
  features     text[] not null default '{}',
  price_label  text not null default '[Заполнить в /admin]',
  is_published boolean not null default true,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists packages_sort_idx on public.packages (sort_order);

drop trigger if exists trg_packages_updated on public.packages;
create trigger trg_packages_updated before update on public.packages
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- leads — заявки с формы (Boarding pass = The quote).
-- ---------------------------------------------------------------------
create table if not exists public.leads (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 1 and 120),
  contact     text not null check (char_length(contact) between 3 and 160),
  city        text check (city is null or char_length(city) <= 120),
  plan        text check (plan is null or char_length(plan) <= 120),
  message     text check (message is null or char_length(message) <= 2000),
  source      text not null default 'site' check (char_length(source) <= 40),
  user_agent  text check (user_agent is null or char_length(user_agent) <= 400),
  status      text not null default 'new' check (status in ('new', 'in_progress', 'done', 'spam')),
  admin_note  text,
  notified_at timestamptz
);
create index if not exists leads_created_idx on public.leads (created_at desc);
create index if not exists leads_status_idx on public.leads (status);

-- ---------------------------------------------------------------------
-- Права и RLS
-- ---------------------------------------------------------------------
alter table public.admin_users   enable row level security;
alter table public.site_settings enable row level security;
alter table public.projects      enable row level security;
alter table public.packages      enable row level security;
alter table public.leads         enable row level security;

grant select on public.site_settings, public.projects, public.packages to anon, authenticated;
-- leads: прямой INSERT с клиента закрыт — заявки пишет только Edge Function
-- submit-booking (service_role) после проверок Security Shield.
revoke insert on public.leads from anon, authenticated;
grant select, insert, update, delete on public.site_settings, public.projects, public.packages to authenticated;
grant select, update, delete on public.leads to authenticated;
grant select on public.admin_users to authenticated;

-- admin_users: пользователь видит только свою запись (для проверки доступа в /admin)
drop policy if exists "admin_users: read own" on public.admin_users;
create policy "admin_users: read own" on public.admin_users
  for select to authenticated using (user_id = auth.uid());

-- site_settings
drop policy if exists "site_settings: public read" on public.site_settings;
create policy "site_settings: public read" on public.site_settings
  for select to anon, authenticated using (true);

drop policy if exists "site_settings: admin write" on public.site_settings;
create policy "site_settings: admin write" on public.site_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- projects
drop policy if exists "projects: public read published" on public.projects;
create policy "projects: public read published" on public.projects
  for select to anon, authenticated using (is_published or public.is_admin());

drop policy if exists "projects: admin write" on public.projects;
create policy "projects: admin write" on public.projects
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- packages
drop policy if exists "packages: public read published" on public.packages;
create policy "packages: public read published" on public.packages
  for select to anon, authenticated using (is_published or public.is_admin());

drop policy if exists "packages: admin write" on public.packages;
create policy "packages: admin write" on public.packages
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- leads: публичной вставки нет (Security Shield). Заявку создаёт только
-- Edge Function submit-booking под service_role; читать/менять — только админ.
drop policy if exists "leads: public insert" on public.leads;

drop policy if exists "leads: admin read" on public.leads;
create policy "leads: admin read" on public.leads
  for select to authenticated using (public.is_admin());

drop policy if exists "leads: admin update" on public.leads;
create policy "leads: admin update" on public.leads
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "leads: admin delete" on public.leads;
create policy "leads: admin delete" on public.leads
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------
-- Storage: публичный бакет media (видео и постеры)
-- Лимит размера файла берётся из настроек проекта (Storage → Settings).
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, allowed_mime_types)
values (
  'media', 'media', true,
  array['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media: public read" on storage.objects;
create policy "media: public read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'media');

drop policy if exists "media: admin insert" on storage.objects;
create policy "media: admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and public.is_admin());

drop policy if exists "media: admin update" on storage.objects;
create policy "media: admin update" on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());

drop policy if exists "media: admin delete" on storage.objects;
create policy "media: admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'media' and public.is_admin());

-- ---------------------------------------------------------------------
-- Стартовые данные
-- ---------------------------------------------------------------------
insert into public.site_settings (id) values (1) on conflict (id) do nothing;
-- Слоган в hero больше не повторяет кнопку «Book your flight» (старое значение меняем только если не трогали).
update public.site_settings set hero_title = 'Modest words. Spectacular footage.'
  where id = 1 and hero_title = 'Book your flight.';

-- Пакеты: названия и состав из брендинг.html (Film / + Page / + Campaign;
-- «Film. Landing page. Campaign.»). Описания и цены — заглушки.
insert into public.packages (code, name, subtitle, description, features, price_label, sort_order) values
  ('film',      'Film',         'Flight plan', '[Заполнить в /admin]', array['Film'],                             '[Заполнить в /admin]', 10),
  ('film_page', 'Film + Page',  'Flight plan', '[Заполнить в /admin]', array['Film', 'Landing page'],             '[Заполнить в /admin]', 20),
  ('full',      'Full package', 'Flight plan', '[Заполнить в /admin]', array['Film', 'Landing page', 'Campaign'], '[Заполнить в /admin]', 30)
on conflict (code) do nothing;

-- Портфолио: в брендбуке нет ни одного утверждённого кейса → только черновые слоты.
insert into public.projects (title, client, category, description, video_source, video_url, poster_url, is_published, sort_order)
select v.title, v.client, v.category, v.description, 'link', '', '', true, v.sort_order
from (values
  ('[Заполнить в /admin]', '[Заполнить в /admin]', '[Заполнить в /admin]', '[Заполнить в /admin]', 10),
  ('[Заполнить в /admin]', '[Заполнить в /admin]', '[Заполнить в /admin]', '[Заполнить в /admin]', 20),
  ('[Заполнить в /admin]', '[Заполнить в /admin]', '[Заполнить в /admin]', '[Заполнить в /admin]', 30)
) as v(title, client, category, description, sort_order)
where not exists (select 1 from public.projects);
