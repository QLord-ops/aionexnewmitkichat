const COOKIE_CONSENT_KEY = 'aionex-cookie-consent-v2';
const AIONEX_PIXEL_ID = '1039100638649248';
let aionexPixelLoaded = false;

function readCookieConsent() {
  try { return JSON.parse(localStorage.getItem(COOKIE_CONSENT_KEY) || 'null'); }
  catch { return null; }
}

function loadAionexPixel() {
  if (aionexPixelLoaded || !AIONEX_PIXEL_ID) return;
  aionexPixelLoaded = true;

  window.fbq = window.fbq || function fbq() {
    window.fbq.callMethod
      ? window.fbq.callMethod.apply(window.fbq, arguments)
      : window.fbq.queue.push(arguments);
  };
  if (!window._fbq) window._fbq = window.fbq;
  window.fbq.push = window.fbq;
  window.fbq.loaded = true;
  window.fbq.version = '2.0';
  window.fbq.queue = window.fbq.queue || [];

  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);

  window.fbq('init', AIONEX_PIXEL_ID);
  window.fbq('track', 'PageView');
}

function applyCookieConsent(consent) {
  const preferences = Boolean(consent?.preferences);
  const marketing = Boolean(consent?.marketing);
  document.documentElement.dataset.cookiePreferences = preferences ? 'allowed' : 'denied';
  document.documentElement.dataset.cookieMarketing = marketing ? 'allowed' : 'denied';
  if (marketing) loadAionexPixel();
}

function saveCookieConsent(options) {
  const preferences = typeof options === 'object' ? options.preferences : options;
  const marketing = typeof options === 'object' ? options.marketing : false;
  const consent = {
    necessary: true,
    preferences: Boolean(preferences),
    marketing: Boolean(marketing),
    savedAt: new Date().toISOString(),
  };
  localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify({
    ...consent,
  }));
  applyCookieConsent(consent);
}

const COOKIE_TEXT = {
  de: {
    aria: 'Cookie-Hinweis',
    title: 'Datenschutz-Einstellungen',
    intro: 'Wir verwenden technisch notwendige Speicherungen sowie – mit Ihrer Zustimmung – Komfortfunktionen und den AIONEX Pixel zur Messung von Kampagnen.',
    necessary: 'Nur notwendige',
    settings: 'Einstellungen',
    all: 'Alle akzeptieren',
    close: 'Schließen',
    kicker: 'Datenschutz',
    heading: 'Cookie-Einstellungen',
    lead: 'Sie entscheiden, welche optionalen Speicherungen erlaubt sind. Ihre Auswahl kann jederzeit im Footer geändert werden.',
    optNecessary: 'Technisch notwendig',
    optNecessaryHint: 'Speichert Ihre Einwilligungsentscheidung und ermöglicht grundlegende Funktionen.',
    optPreferences: 'Komfort & Präferenzen',
    optPreferencesHint: 'Speichert Theme-Auswahl, Chat-Sitzung und Chatverlauf lokal in Ihrem Browser.',
    optMarketing: 'Marketing & AIONEX Pixel',
    optMarketingHint: 'Erlaubt den Meta Pixel mit Dataset ID {id} zur Kampagnenmessung.',
    detail: 'Der KI-Chat kann Nachrichten an den AIONEX-Server und an OpenAI übertragen. Der AIONEX Pixel wird nur nach Zustimmung geladen. Details finden Sie in der {link}.',
    detailLink: 'Datenschutzerklärung',
    save: 'Auswahl speichern',
  },
  en: {
    aria: 'Cookie notice',
    title: 'Privacy settings',
    intro: 'We use technically necessary storage and, with your consent, comfort features and the AIONEX pixel to measure campaigns.',
    necessary: 'Necessary only',
    settings: 'Settings',
    all: 'Accept all',
    close: 'Close',
    kicker: 'Privacy',
    heading: 'Cookie settings',
    lead: 'You decide which optional storage is allowed. You can change your choice at any time in the footer.',
    optNecessary: 'Technically necessary',
    optNecessaryHint: 'Stores your consent decision and enables basic functions.',
    optPreferences: 'Comfort & preferences',
    optPreferencesHint: 'Stores the colour scheme, chat session and chat history locally in your browser.',
    optMarketing: 'Marketing & AIONEX pixel',
    optMarketingHint: 'Allows the Meta pixel with dataset ID {id} for campaign measurement.',
    detail: 'The AI chat can transfer messages to the AIONEX server and to OpenAI. The AIONEX pixel is only loaded after you consent. Details are in the {link}.',
    detailLink: 'privacy policy (in German)',
    save: 'Save selection',
  },
  ru: {
    aria: 'Уведомление о cookies',
    title: 'Настройки конфиденциальности',
    intro: 'Мы используем технически необходимое хранение данных, а с вашего согласия также функции удобства и пиксель AIONEX для оценки рекламных кампаний.',
    necessary: 'Только необходимые',
    settings: 'Настройки',
    all: 'Принять все',
    close: 'Закрыть',
    kicker: 'Конфиденциальность',
    heading: 'Настройки cookies',
    lead: 'Вы решаете, какое дополнительное хранение данных разрешено. Изменить выбор можно в любой момент внизу страницы.',
    optNecessary: 'Технически необходимые',
    optNecessaryHint: 'Сохраняют ваше решение о согласии и обеспечивают базовые функции.',
    optPreferences: 'Удобство и предпочтения',
    optPreferencesHint: 'Сохраняют выбранную тему, сессию чата и историю чата локально в вашем браузере.',
    optMarketing: 'Маркетинг и пиксель AIONEX',
    optMarketingHint: 'Разрешает Meta Pixel с Dataset ID {id} для оценки рекламных кампаний.',
    detail: 'ИИ-чат может передавать сообщения на сервер AIONEX и в OpenAI. Пиксель AIONEX загружается только после вашего согласия. Подробности в {link}.',
    detailLink: 'политике конфиденциальности (на немецком)',
    save: 'Сохранить выбор',
  },
};

function createCookieUi() {
  const lang = (document.documentElement.lang || 'de').slice(0, 2).toLowerCase();
  const t = COOKIE_TEXT[lang] || COOKIE_TEXT.de;
  const detail = t.detail.replace('{link}', `<a href="datenschutz.html">${t.detailLink}</a>`);
  const wrapper = document.createElement('div');
  wrapper.innerHTML = `
    <aside class="cookie-banner" aria-label="${t.aria}">
      <div><strong>${t.title}</strong>
      <p>${t.intro}</p></div>
      <div class="cookie-actions">
        <button type="button" data-cookie-action="necessary">${t.necessary}</button>
        <button type="button" data-cookie-action="settings">${t.settings}</button>
        <button type="button" class="cookie-primary" data-cookie-action="all">${t.all}</button>
      </div>
    </aside>
    <div class="cookie-modal" aria-hidden="true">
      <div class="cookie-backdrop" data-cookie-close></div>
      <section class="cookie-dialog" role="dialog" aria-modal="true" aria-labelledby="cookie-title">
        <button type="button" class="cookie-close" data-cookie-close aria-label="${t.close}">×</button>
        <span>${t.kicker}</span><h2 id="cookie-title">${t.heading}</h2>
        <p>${t.lead}</p>
        <label class="cookie-option"><span><b>${t.optNecessary}</b><small>${t.optNecessaryHint}</small></span><input type="checkbox" checked disabled></label>
        <label class="cookie-option"><span><b>${t.optPreferences.replace('&', '&amp;')}</b><small>${t.optPreferencesHint}</small></span><input class="cookie-preferences" type="checkbox"></label>
        <label class="cookie-option"><span><b>${t.optMarketing.replace('&', '&amp;')}</b><small>${t.optMarketingHint.replace('{id}', AIONEX_PIXEL_ID)}</small></span><input class="cookie-marketing" type="checkbox" checked></label>
        <p class="cookie-detail">${detail}</p>
        <button type="button" class="cookie-save cookie-primary">${t.save}</button>
      </section>
    </div>`;
  document.body.appendChild(wrapper);

  const banner = document.querySelector('.cookie-banner');
  const modal = document.querySelector('.cookie-modal');
  const preferences = modal.querySelector('.cookie-preferences');
  const marketing = modal.querySelector('.cookie-marketing');
  const current = readCookieConsent();
  if (current) {
    banner.hidden = true;
    preferences.checked = Boolean(current.preferences);
    marketing.checked = Boolean(current.marketing);
    applyCookieConsent(current);
  }

  const openSettings = () => {
    const consent = readCookieConsent();
    preferences.checked = Boolean(consent?.preferences);
    marketing.checked = consent ? Boolean(consent.marketing) : true;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
  };
  const closeSettings = () => {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  };
  const finish = value => {
    saveCookieConsent(typeof value === 'object' ? value : { preferences: value, marketing: value });
    banner.hidden = true;
    closeSettings();
  };

  document.querySelectorAll('.cookie-settings-trigger').forEach(button => button.addEventListener('click', openSettings));
  banner.querySelector('[data-cookie-action="necessary"]').addEventListener('click', () => finish({ preferences: false, marketing: false }));
  banner.querySelector('[data-cookie-action="all"]').addEventListener('click', () => finish({ preferences: true, marketing: true }));
  banner.querySelector('[data-cookie-action="settings"]').addEventListener('click', openSettings);
  modal.querySelector('.cookie-save').addEventListener('click', () => finish({ preferences: preferences.checked, marketing: marketing.checked }));
  modal.querySelectorAll('[data-cookie-close]').forEach(item => item.addEventListener('click', closeSettings));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && modal.classList.contains('open')) closeSettings(); });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', createCookieUi);
else createCookieUi();
