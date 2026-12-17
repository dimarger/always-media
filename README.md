# always.media · сайт FPV-видеопродакшена

React 18 + TypeScript + Vite + Tailwind CSS · Supabase (БД, Auth, Storage, Edge Functions) · GitHub Pages.

- Публичный сайт: `https://<user>.github.io/<repo>/#/`
- Админ-панель: `https://<user>.github.io/<repo>/#/admin`

---

## 1. Сводка по бренду (источник: `брендинг.html`)

| Что | Значение |
|---|---|
| Позиционирование | «Light base. Dark only behind footage.» Скромные слова, зрелищные кадры: бренд обрамляет фильм и уходит в сторону |
| Цвета | Light `#F6F7F9` · Graphite `#14171C` · Dark `#0E1116` (только под видео) · Signal `#F43B39` (одна точка, одна кнопка, один акцент) · ink-2 `#5b616b` · ink-3 `#8a9099` · line `#dfe2e7` / `#eceef1` |
| Градиент «footage» | `radial-gradient(120% 90% at 72% 18%, #ffc38f, #e0835a, #7a4f5e, #2b3047, #0E1116)`: плейсхолдер вместо видео |
| UI-шрифт | системный стек (`SF Pro Display`, `Inter`, `Segoe UI`, Roboto), mono: `SF Mono` |
| Шрифты логотипа | 4 кандидата: Krona One · Prompt Italic 700 · Titillium Web 700 · Fraunces 700 (финальный выбор **открыт**) |
| Иврит | Heebo (по умолчанию) · Assistant · Rubik · Noto Sans Hebrew · Frank Ruhl Libre |
| Логотип | строчное латинское `always.media` (решено). Сигнал: Full stop · i-dot · Propeller (выбор **открыт**). Регистр: «Current lean: lowercase» |
| Движение | «One dot moves. Never two.» Lift-off / Flyby / Rec; в hero точка взлетает через 1.6 c, затем каждые 5.2 c |
| Тэглайн | **Book your flight.** (на английском, на иврите тоже) |
| Язык | авиа-слова, где уместно: Boarding pass = The quote · Flight plan = The package · Departures = New work · Now boarding = A launch · Cleared = Approved cut |
| Пакеты | Film · Film + Page · Full package (Film. Landing page. Campaign.) Цены в брендбуке **не утверждены** |
| Правила | никаких заявлений про лицензии/страховку, никаких фейковых отзывов, «Named clients over adjectives», без неона и «игрового HUD» |
| Локация | Haifa |

Структура сайта: **Header** → **Hero** (фоновое видео) → **Departures** (шоурил + ролики) → **One take** (траектория полёта по скроллу) → **Flight plan** (пакеты) → **Boarding pass** (форма-посадочный талон) → **Footer** (CTA «Book your flight.» + контакты).

### Что заполняется в /admin
Всё, чего нет в брендбуке, засеяно заглушкой `[Заполнить в /admin]`: ссылки на видео и постеры, шоурил, ролики портфолио, описания и цены пакетов, WhatsApp / телефон / email / Instagram.

### Логотипы 01 / 03 / 06 / 10: важно
В `брендинг.html` нет логотипов с такими номерами. Поэтому каждый номер это настраиваемая пара «версия + шрифт» (`site_settings.logo_variants`). Стартовое соответствие (**допущение**, сетка «шрифт × версия»):

| № | Версия | Шрифт |
|---|---|---|
| 01 | Full stop | Krona One |
| 03 | Propeller | Krona One |
| 06 | Propeller | Prompt Italic |
| 10 | Full stop | Fraunces |

Меняется в **/admin → Настройки бренда** без правки кода.

---

## 2. Структура проекта

```
├─ .github/workflows/deploy.yml        # автодеплой на GitHub Pages при пуше в main
├─ supabase/
│  ├─ schema.sql                       # таблицы, RLS, бакет media, стартовые данные
│  └─ functions/notify-telegram/index.ts
├─ src/
│  ├─ components/BrandLogo.tsx         # изолированный логотип (01/03/06/10, intro/idle/hover)
│  ├─ components/                      # Header, Hero, Works, VideoPlayer, OneTake, Packages, LeadForm, Footer
│  ├─ admin/                           # Login, LeadsTab, ProjectsTab, PackagesTab, SettingsTab, MediaInput
│  ├─ pages/Home.tsx, pages/Admin.tsx
│  ├─ lib/ (supabase, types, defaults, content, media), hooks/useSiteData.ts
│  ├─ motion/                          # GSAP + Lenis: smoothScroll, TiltCard, TextMotion, ScrollChoreography, PageTransition
│  └─ App.tsx                          # HashRouter: / и /admin
├─ vite.config.ts                      # base: './'
└─ .env.example
```

### Motion & Hero (v3)

- **Hero — кинематографичный «бампер»**: полноэкранное видео на фоне (`public/hero-fpv.mp4`, 1920×1080, 13 c, без звука, ~4.3 МБ; постер `public/hero-fpv-poster.jpg`) — монтаж реальных аэросъёмок (туманный лес → каньон с рекой → прибрежные скалы → каньон). Сначала по центру появляется титульная карточка: слоган шрифтом `Instrument Serif` italic (маска + подъём слов через GSAP `SplitText`, тонкая линия), шапка и UI в этот момент скрыты. Затем карточка уходит вверх, кадр светлеет (`am-hero-dim` 0.82 → 0.24), видео продолжает крутиться в фоне, а внизу появляются CTA и «Scroll to explore». Видео ставится на паузу вне вьюпорта и на скрытой вкладке. Своё видео можно задать в `/admin` полем `hero_video_url` (прямая ссылка на файл). При `prefers-reduced-motion` / Skip — статичный постер без автоплея и без сцены.
- **Lenis + GSAP** (`src/motion/smoothScroll.ts`, `gsap.ts`): инерционный скролл через `gsap.ticker`, синхронизированный со `ScrollTrigger`; кастомные кривые `amOut` (`cubic-bezier(0.16,1,0.3,1)`), `amInOut`, `amBack`; блокировки скролла для интро-шторки и оверлеев; авто-отключение при `prefers-reduced-motion` / Skip.
- **Скролл-сцены**: `OneTake` — pin + scrub (полётная траектория, телеметрия), `Packages` — pin + горизонтальный scrub (на мобильных/при reduced-motion — вертикальный стек), `ExpandingReel` / `MediaReveal` / `LineReveal` / `ScrollRibbon` — `ScrollTrigger` scrub.
- **Микроинтерактив**: магнитные кнопки `LusionButton` со спотлайтом, 3D-tilt карточек шоукейса (`TiltCard`) с параллаксом изображений. Системный курсор ОС (кастомный курсор убран).
- **Шрифты**: Inter + JetBrains Mono + Instrument Serif подключены в `index.html`.
- **Ассеты героя**: футаж — Mixkit Free License (клипы 50869, 41401, 36615), нарезан и сведён в ffmpeg (кроссфейды 0.35 c, лёгкий грейд). При замене на собственную съёмку просто положите файл в `public/` или укажите URL в админке.

---

## 3. Настройка Supabase

1. Создайте проект на [supabase.com](https://supabase.com).
2. **SQL Editor → New query** → вставьте содержимое `supabase/schema.sql` → **Run**. Скрипт идемпотентный, его можно запускать повторно.
   Он создаёт таблицы `site_settings`, `projects`, `packages`, `leads`, служебную `admin_users`, политики RLS, публичный бакет `media` и стартовые данные.
3. **Authentication → Sign In / Providers**: оставьте Email, **выключите «Allow new users to sign up»** (регистрация не нужна).
4. **Authentication → Users → Add user → Create new user**: email + пароль администратора (отметьте «Auto Confirm User»).
5. Дайте этому пользователю права админа (SQL Editor):
   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users where email = 'you@example.com';
   ```
6. **Project Settings → API**: скопируйте `Project URL` и `anon` / `publishable` key.
7. (Опционально) **Storage → Settings**: поднимите лимит размера файла, если будете грузить тяжёлые видео (на бесплатном тарифе лимит 50 MB; для длинных роликов удобнее ссылка YouTube/Vimeo).

### Как устроена безопасность
- Аноним может только **читать** настройки, опубликованные ролики и пакеты и **создавать** заявку (только со статусом `new`).
- Читать / менять / удалять заявки и редактировать контент может только пользователь из `admin_users` (функция `is_admin()`).
- Загрузка в Storage `media` разрешена только админам, чтение публичное.

---

## 4. Telegram-уведомления (Edge Function)

Токен бота **не попадает во фронтенд**: он хранится в секретах функции.

1. Создайте бота у [@BotFather](https://t.me/BotFather) → получите `TELEGRAM_BOT_TOKEN`.
2. Напишите боту (или добавьте его в группу) и узнайте `chat_id` (например, через `https://api.telegram.org/bot<TOKEN>/getUpdates`).
3. Установите [Supabase CLI](https://supabase.com/docs/guides/cli) и выполните в корне проекта:
   ```bash
   supabase login
   supabase link --project-ref <YOUR-PROJECT-REF>
   supabase secrets set TELEGRAM_BOT_TOKEN=123456:ABC... TELEGRAM_CHAT_ID=-1001234567890
   supabase functions deploy notify-telegram --no-verify-jwt
   ```
   `--no-verify-jwt` нужен, чтобы функцию можно было вызвать с публичного сайта (в том числе с новыми ключами `sb_publishable_…`). Злоупотребление исключено логикой функции: она принимает только `lead_id`, сама читает заявку из базы service-ключом, отправляет уведомление **один раз** и только для заявок не старше 15 минут.

`SUPABASE_URL` и `SUPABASE_SERVICE_ROLE_KEY` Supabase подставляет в функцию автоматически.

---

## 5. Локальный запуск

```bash
cp .env.example .env      # впишите VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY
npm install
npm run dev               # http://localhost:5173/#/  и  /#/admin
npm run build             # tsc --noEmit && vite build → dist/
```
Без ключей Supabase публичная часть открывается на стартовых данных, а админка показывает подсказку.

---

## 6. Деплой на GitHub Pages

1. Создайте репозиторий и запушьте код в ветку `main`.
2. **Settings → Secrets and variables → Actions → New repository secret**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   (anon / publishable key публичный по своей природе: данные защищает RLS.)
3. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Пуш в `main` (или **Actions → Deploy to GitHub Pages → Run workflow**) соберёт и опубликует сайт.
5. Рекомендуется закоммитить `package-lock.json` (после первого `npm install`), тогда workflow ставит зависимости строго по нему через `npm ci`.

Почему без 404: используется `HashRouter` (маршруты `/#/admin`) и `base: './'` в `vite.config.ts`, поэтому перезагрузка любой страницы и работа из подпапки `/<repo>/` не ломаются.

---

## 7. Админ-панель `/#/admin`

| Вкладка | Возможности |
|---|---|
| **Заявки** | список, фильтр по статусу (Новая / В работе / Закрыта / Спам) и пакету, поиск, смена статуса, заметка менеджера, отметка о доставке в Telegram, удаление |
| **Портфолио** | создание / редактирование / удаление роликов, публикация, порядок (↑↓), видео загрузкой в Storage или ссылкой (YouTube, Vimeo, mp4), постер |
| **Пакеты** | CRUD пакетов: название, надзаголовок, состав, описание, цена, публикация, порядок |
| **Логотипы (Logo Switcher)** | 14 вариантов: **8 новых** только заглавными (`AM` / `A.M` / `ALWAYS.MEDIA`, №1–8, без строчной «am» и дуг снизу) + **6 отобранных из `top20_logo_showcase.html`** (`Showcase #11`, `#12`, `#13`, `#14`, `#15`, `#29`). Для showcase-вариантов тумблер **UPPERCASE / lowercase**: UPPERCASE — та же композиция (крыло, траектория, срез, REC-точка, шлейф, киль), но с новой остроугольной `AM` и заглавным `ALWAYS.MEDIA`; lowercase — оригинал заказчика со строчной «am». Сетка карточек с превью на тёмном и светлом фоне, клик мгновенно применяет вариант в шапке, футере, кольце hero, посадочном талоне и favicon. Ползунки **Size / Scale** (75–140 %) и **Accent Offset** (−12…+12, двигает акцентную точку/вектор, включая REC-точку #14) работают для всех 14 вариантов; кнопка **Reset to Default**, копирование выбора для чата. Хранится в `localStorage` (`am-logo-prefs-v1`: `id`, `scale`, `accent`, `showcaseCase`), код — `src/lib/logos.tsx`, `src/lib/showcaseLogos.tsx`, `src/lib/showcaseArt.ts`, `src/lib/allLogos.ts`, `src/lib/logoPrefs.ts`, `src/components/SiteLogo.tsx` |
| **Настройки бренда** | шрифт иврита, тексты Hero, фоновое видео и постер, шоурил, блок One take, контакты (логотип вынесен во вкладку «Логотипы») |

## 8. Форма заявки
Посадочный талон из брендбука обновляется вживую (Passenger, From, Flight plan, номер рейса `AM xxx`, штрихкод). Антиспам: скрытое honeypot-поле и минимальное время заполнения 2.5 c; ограничения длины полей на уровне БД. После записи в `leads` вызывается `notify-telegram`.
