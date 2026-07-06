# AIONEX Website

Готовый статический лендинг по предоставленным референсам.

## Запуск

Откройте `index.html` в браузере или запустите папку через любой локальный веб-сервер.

## Структура

- `index.html` — разметка сайта
- `styles.css` — дизайн и адаптив
- `script.js` — мобильное меню, FAQ и анимации
- `assets/consultant.png` — оригинальное hero-изображение с прозрачным фоном
- `backend/server.py` — потоковый API для AIONEX KI-Assistent
- `start-chatbot.ps1` — запуск backend чат-бота

## Запуск KI-Assistent

1. Скопируйте `backend/.env.example` в `backend/.env`.
2. Добавьте в `.env` значение `OPENAI_API_KEY`.
3. Запустите `start-chatbot.ps1`.
4. Откройте сайт и нажмите круглую кнопку `AI` в правом нижнем углу.

Для опубликованного сайта укажите адрес backend перед `script.js`:

```html
<script>window.AIONEX_CHAT_API = "https://bot.example.com";</script>
```

Контактные данные, ссылки на Impressum/Datenschutz и реальные логотипы компаний сейчас используются как демонстрационные и требуют замены перед публикацией.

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
