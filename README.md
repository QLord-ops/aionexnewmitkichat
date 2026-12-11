# AIONEX Website

Статический лендинг AIONEX на трёх языках (DE, EN, RU) и backend для формы заявки,
ИИ-чата, WhatsApp и телефонного ассистента.

## Структура

- `src/page.html` — шаблон страницы (один на все языки)
- `src/i18n/de.json`, `en.json`, `ru.json` — все тексты, цены, шаги демо и ответы чата
- `scripts/build-site.py` — сборка: из шаблона и текстов получает `index.html` (DE),
  `en.html`, `ru.html` и обновляет папку `ionos-deploy/`
- `styles.css` — дизайн (светлая тема по умолчанию и тёмная с оранжевым акцентом)
- `script.js` — тема, меню, демо на телефоне, конфигуратор пакетов, пример заявки,
  формы и чат
- `cookies.js`, `cookies.css` — баннер и настройки cookies (DE, EN, RU)
- `impressum.html`, `datenschutz.html`, `cookies.html`, `legal.css` — юридические
  страницы (только на немецком, правятся вручную)
- `assets/` — логотип, иконки, шрифты Montserrat и Manrope (лицензия OFL)
- `backend/server.py` — API сайта (`/api/lead`, `/api/chat`), WhatsApp и телефонный бот
- `ionos-deploy/` — готовый набор файлов для статического хостинга

## Как менять тексты и цены

`index.html`, `en.html` и `ru.html` создаются сборкой, вручную их не правят.

1. Измените текст в `src/i18n/<язык>.json` (структура в трёх файлах одинаковая)
   или разметку в `src/page.html`.
2. Запустите сборку (нужен только Python 3, без зависимостей):

   ```bash
   python3 scripts/build-site.py
   ```

3. Сборка обновит страницы, ключи версий `?v=` у CSS/JS и папку `ionos-deploy/`.

Сборку нужно запускать и после правок в `styles.css`, `script.js`, `cookies.css`,
`cookies.js` или `legal.css`: статические файлы кэшируются на год (`.htaccess`),
и браузер получит новую версию только при новом ключе `?v=`.

Цены есть в трёх местах, менять их нужно вместе: тексты в `src/i18n/*.json`,
а в `backend/server.py` — `SYSTEM_PROMPT`, `PUBLISHED_PRICES_EUR` и
`website_price_reply` (чат на сайте называет только эти опубликованные цены,
любую другую сумму сервер заменяет стандартным ответом).

## Локальный запуск

Только сайт (формы и чат обращаются к `http://127.0.0.1:8000`):

```bash
python3 -m http.server 5500
```

Сайт вместе с backend: скопируйте `backend/.env.example` в `backend/.env`, добавьте
`OPENAI_API_KEY` и запустите `start-chatbot.ps1` (Windows) или

```bash
cd backend && python3 -m uvicorn server:app --host 127.0.0.1 --port 8000
```

Сайт откроется на `http://127.0.0.1:8000`.

## Backend сайта

- `POST /api/lead` — заявка с формы, проверки сайта и чата. Обязателен телефон
  или e-mail, остальные поля (`firstName`, `lastName`, `interest`, `website`,
  `language`, `message`, `source`) необязательны. Письмо уходит на `LEAD_TO_EMAIL`
  через Resend (`RESEND_API_KEY`) или SMTP.
- `POST /api/chat` — ответы ИИ-ассистента (нужен `OPENAI_API_KEY`).
- `GET /api/health` — проверка настроек.

На опубликованном сайте по умолчанию используется
`https://aionexnewmitkichat.onrender.com`. Другой адрес backend задаётся перед
`script.js`:

```html
<script>window.AIONEX_CHAT_API = "https://api.example.com";</script>
```

Новый сайт и новый backend выкладываются вместе: старая версия backend требовала
в заявке и телефон, и e-mail и отклонит заявки новой формы.

## Автоматизация WhatsApp

Backend поддерживает официальный WhatsApp Business Platform / Cloud API webhook.
Это автоматизирует сообщения, которые клиенты пишут напрямую на номер
`+49 160 96286290` через `https://wa.me/4916096286290`.

1. Подключите номер `+49 160 96286290` в Meta как WhatsApp Business Platform phone number.
2. В `backend/.env` заполните:
   - `WHATSAPP_ACCESS_TOKEN`
   - `WHATSAPP_PHONE_NUMBER_ID`
   - `WHATSAPP_VERIFY_TOKEN`
   - `WHATSAPP_APP_SECRET` (рекомендуется для проверки подписи webhook)
3. В настройках Meta Webhooks укажите callback URL:
   `https://ВАШ-БЭКЕНД/api/whatsapp/webhook`
4. В поле Verify token укажите то же значение, что в `WHATSAPP_VERIFY_TOKEN`.
5. Подпишитесь на webhook field `messages`.

После этого входящие WhatsApp-сообщения будут обрабатываться endpoint'ом
`POST /api/whatsapp/webhook`, а ответы будут отправляться через Graph API
`/{WHATSAPP_API_VERSION}/{WHATSAPP_PHONE_NUMBER_ID}/messages`.

## Полноценный звонобот

Backend поддерживает реальный входящий звонобот через Twilio Programmable Voice.
Сценарий: клиент звонит на Twilio-номер, Twilio отправляет webhook в FastAPI,
бот говорит по телефону, слушает речь клиента через speech input, квалифицирует
заявку и отправляет lead на email AIONEX.

1. Купите или подключите номер в Twilio Programmable Voice.
2. В Render/сервере задайте переменные:
   - `PUBLIC_BASE_URL=https://aionexnewmitkichat.onrender.com`
   - `TWILIO_AUTH_TOKEN` для проверки `X-Twilio-Signature`
   - `VOICE_BOT_LANGUAGE=de-DE`
   - `VOICE_BOT_VOICE=alice`
   - `VOICE_LEAD_FALLBACK_EMAIL=voice-lead@aionex.studio`
   - email-переменные `RESEND_API_KEY` или SMTP, чтобы lead реально приходил
3. В настройках Twilio-номера укажите:
   - `A call comes in`: `POST https://aionexnewmitkichat.onrender.com/api/voice/incoming`
   - `Status callback`: `POST https://aionexnewmitkichat.onrender.com/api/voice/status`
4. Проверка backend:
   - `GET /api/voice/health`
   - `POST /api/voice/incoming` вызывается Twilio при входящем звонке
   - `POST /api/voice/respond` получает `SpeechResult` после каждого ответа клиента

Звонобот сначала запрашивает GDPR-согласие, затем собирает тип бизнеса, наличие
сайта, проблему, интересующую услугу, сроки, бюджет, имя/email и формирует
`hot`, `priority` или `cold` lead.
