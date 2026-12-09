# always.media · Спецификация уведомлений notify-telegram

Уведомление о новой заявке с формы «boarding pass» отправляет Edge Function
`supabase/functions/notify-telegram/index.ts` в Telegram-чат администратора.

Источники истины (только они, ничего не выдумывается):

- `supabase/schema.sql` — реальные таблицы и поля;
- `src/components/LeadForm.tsx` — что и когда отправляет форма;
- `src/lib/media.ts` — алгоритм номера рейса (из `брендинг.html`);
- `брендинг.html` — бренд, тон и авиа-словарь.

---

## 1. Бренд и тон

| Параметр | Значение |
|---|---|
| Бренд | always.media |
| Деятельность | FPV-видеопродакшен |
| Локация | Haifa |
| Tagline | Book your flight. |
| Принцип | Modest words. Spectacular footage. |

Тон сообщения: сдержанный, короткие фразы, без восклицательных знаков
и лишних эмодзи. Единственный эмодзи в сообщении — `✈` в первой строке.

---

## 2. Авиа-словарь и реальные поля `leads`

| Термин | Реальное поле |
|---|---|
| boarding pass | само уведомление о новой заявке |
| flight plan | `leads.plan` — имя пакета, выбранного в форме |
| passenger | `leads.name` |
| gate | `leads.contact` — WhatsApp, телефон или email |
| from | `leads.city`; пусто → `Haifa` |
| boarding | `leads.created_at`, время создания в UTC+3 |
| AM 000 | номер заявки, всегда три знака (раздел 4) |

Статусы `Cleared` и `Now boarding` в карточку не выводятся:
поле `leads.status` существует (`new`, `in_progress`, `done`, `spam`),
но шаблон карточки их не содержит, а кнопки (`reply_markup`)
логикой функции не поддерживаются.

---

## 3. Реальная таблица `leads` (schema.sql)

| Поле | Тип | Особенности |
|---|---|---|
| id | uuid | PK, генерируется на клиенте |
| created_at | timestamptz | время создания |
| name | text | NOT NULL, 1–120 |
| contact | text | NOT NULL, 3–160 |
| city | text | NULL допустим, ≤120 |
| plan | text | NULL допустим, ≤120 |
| message | text | NULL допустим, ≤2000 |
| source | text | default `site` |
| user_agent | text | NULL допустим |
| status | text | default `new` |
| admin_note | text | NULL |
| notified_at | timestamptz | NULL = ещё не уведомляли |

Связь с `packages`: внешнего ключа нет. В `leads.plan` хранится текстовое
имя пакета, которое форма берёт из `packages.name`. Поэтому строка
`Flight plan` в карточке — это именно `leads.plan`.

---

## 4. Номер заявки AM 000

Номер выводится тем же алгоритмом, что и на посадочном талоне
(`flightNumber` из `src/lib/media.ts`, алгоритм из `брендинг.html`):

- seed = `name` + (`city` или `Haifa`) — ровно как в `LeadForm.tsx`;
- номер = `(hash % 900) + 100`, то есть всегда три знака: `AM 100`–`AM 999`.

---

## 5. Шаблон карточки

`parse_mode` — `MarkdownV2`. Разделители `---`, `===`, `***` не используются.

```text
✈ AM [id] — boarding pass
Passenger · [name]
Flight plan · [package_name]
Gate · [contact]
From · [city_or_Haifa]
Boarding · [created_at in UTC+3, например 09 Dec 2026, 15:59]

[message, если не пустое]
```

Значения полей:

- `[id]` — номер из раздела 4;
- `[name]`, `[contact]` — `leads.name`, `leads.contact`;
- `[package_name]` — `leads.plan`;
- `[city_or_Haifa]` — `leads.city`, пусто → `Haifa`;
- `[created_at ...]` — `leads.created_at` + 3 часа,
  формат `dd Mmm yyyy, HH:mm` (месяц по-английски);
- `[message]` — `leads.message`.

Правила пустых полей:

- пустые или NULL `name`, `contact`, `plan` → `—`;
- пустой `city` → `Haifa` (по правилу `city_or_Haifa`);
- пустое или NULL `message` → блок сообщения не выводится
  вовсе, пустая строка перед ним тоже не добавляется.

Экранирование: каждая динамическая строка экранируется под `MarkdownV2`.
Обязательные символы:

```text
_ * [ ] ( ) ~ ` > # + - = | { } . ! \
```

---

## 6. Защита и надёжность

- Принимается только запрос `{"lead_id": "<uuid>"}`.
- Заявка читается service-ключом; уведомление отправляется ровно один раз:
  атомарный `UPDATE` `notified_at`, только `status = 'new'`
  и только для заявок не старше 15 минут.
- Ошибка Telegram API: `notified_at` откатывается в NULL,
  функция возвращает JSON-ответ и не падает — webhook остаётся живым.
- Секреты только в секретах функции: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.
  Во фронтенд и в `.env` не попадают.

---

## 7. Команды проверки и деплоя

```bash
supabase login
supabase link --project-ref fqcitmyfgehgejktcmqu
supabase secrets set TELEGRAM_BOT_TOKEN=<token> TELEGRAM_CHAT_ID=<chat_id>
supabase functions deploy notify-telegram --no-verify-jwt
```

Ручная проверка вызова:

```bash
curl -X POST "https://fqcitmyfgehgejktcmqu.supabase.co/functions/v1/notify-telegram" \
  -H "Content-Type: application/json" \
  -H "apikey: <publishable key>" \
  -d "{\"lead_id\": \"<uuid свежей заявки>\"}"
```

Ожидаемый ответ: `{"ok":true}`; `{"ok":true,"skipped":true}` — если заявка
уже уведомлена, не свежая или статус не `new`.

Сборка сайта (функцию не затрагивает):

```bash
npm install
npm run build
```
