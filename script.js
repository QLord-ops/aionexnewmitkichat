/* AIONEX landing page. Texts and demo data come from the #ax-data block that
   scripts/build-site.py writes into each language version of the page. */
(function () {
  'use strict';

  var root = document.documentElement;
  var $ = function (sel, scope) { return (scope || document).querySelector(sel); };
  var $$ = function (sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); };

  var DATA = {};
  try { DATA = JSON.parse(document.getElementById('ax-data').textContent); } catch (e) { DATA = {}; }
  var UI = DATA.ui || null;
  var IND = DATA.ind || [];
  var PKG = DATA.pkg || [];
  var LANG = DATA.lang || root.lang || 'de';

  var RENDER_API = 'https://aionexnewmitkichat.onrender.com';
  var IS_LOCAL = ['localhost', '127.0.0.1'].indexOf(window.location.hostname) !== -1;
  var API_BASE = window.AIONEX_CHAT_API || (IS_LOCAL ? 'http://127.0.0.1:8000' : RENDER_API);

  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function fmt(text, vars) {
    return String(text).replace(/\{(\w+)\}/g, function (match, key) {
      return vars && typeof vars[key] !== 'undefined' ? vars[key] : match;
    });
  }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }
  function fill(parent, children) {
    while (parent.firstChild) parent.removeChild(parent.firstChild);
    children.forEach(function (child) { parent.appendChild(child); });
  }
  function store(key, value) {
    try {
      if (value === undefined) return window.localStorage.getItem(key);
      if (value === null) window.localStorage.removeItem(key); else window.localStorage.setItem(key, value);
    } catch (e) { /* storage can be blocked */ }
    return null;
  }

  /* ---------- Colour scheme ---------- */
  $$('[data-theme-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      store('aionex-theme', next);
    });
  });

  /* ---------- Scroll: progress bar, back to top, hero parallax ---------- */
  var progress = $('.ax-prog');
  var parallax = $('.ax-par');
  var scrollQueued = false;
  function onScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(function () {
      scrollQueued = false;
      var y = Math.max(0, window.scrollY || window.pageYOffset || 0);
      var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (progress) progress.style.transform = 'scaleX(' + Math.min(1, y / max).toFixed(4) + ')';
      root.classList.toggle('ax-attop', y < 320);
      if (parallax && !reduceMotion && y < 1400) parallax.style.transform = 'translateY(' + Math.round(y * 0.12) + 'px)';
    });
  }
  root.classList.add('ax-attop');
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  $$('[data-to-top]').forEach(function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  });

  /* ---------- Scroll reveal and floating cards ---------- */
  (function () {
    if (reduceMotion || !('IntersectionObserver' in window)) return;
    var picked = $$('section h2, section h2 + p, .ax-fl, details, section ol > li').filter(function (node) {
      return !node.closest('#top');
    });
    var items = picked.filter(function (node) {
      return !picked.some(function (other) { return other !== node && other.contains(node); });
    });
    var seen = new Map();
    items.forEach(function (node) {
      var n = seen.get(node.parentNode) || 0;
      seen.set(node.parentNode, n + 1);
      node.style.transitionDelay = Math.min(n, 5) * 90 + 'ms';
      node.classList.add('ax-rv');
    });
    root.classList.add('ax-anim');
    var fired = false;
    function show(node) {
      node.classList.add('ax-in');
      window.setTimeout(function () { node.style.transitionDelay = ''; node.classList.add('ax-done'); }, 1600);
    }
    var io = new IntersectionObserver(function (entries) {
      fired = true;
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { show(entry.target); io.unobserve(entry.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (node) { io.observe(node); });
    window.setTimeout(function () { if (!fired) items.forEach(show); }, 2500);

    var floating = $$('.ax-fl');
    floating.forEach(function (node, k) {
      node.style.animationDuration = (5.2 + (k % 4) * 0.6) + 's';
      node.style.animationDelay = (-(k % 5) * 1.3) + 's';
    });
    var io2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { entry.target.classList.toggle('ax-live', entry.isIntersecting); });
    }, { threshold: 0 });
    floating.forEach(function (node) { io2.observe(node); });
  })();

  /* ---------- Mobile menu ---------- */
  (function () {
    var burger = $('[data-menu-toggle]');
    var menu = $('#ax-mnav');
    if (!burger || !menu) return;
    function setOpen(open) {
      menu.hidden = !open;
      burger.setAttribute('aria-expanded', String(open));
    }
    burger.addEventListener('click', function () { setOpen(menu.hidden); });
    menu.addEventListener('click', function (event) { if (event.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !menu.hidden) { setOpen(false); burger.focus(); }
    });
    document.addEventListener('click', function (event) {
      if (!menu.hidden && !event.target.closest('.ax-bar')) setOpen(false);
    });
    if (window.matchMedia) {
      var wide = window.matchMedia('(min-width: 1041px)');
      var onWide = function () { if (wide.matches) setOpen(false); };
      if (wide.addEventListener) wide.addEventListener('change', onWide); else if (wide.addListener) wide.addListener(onWide);
    }
  })();

  /* ---------- Backend ---------- */
  function postJson(path, body, timeoutMs) {
    var controller = 'AbortController' in window ? new AbortController() : null;
    var timer = controller ? window.setTimeout(function () { controller.abort(); }, timeoutMs || 75000) : null;
    return fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller ? controller.signal : undefined
    }).then(function (response) {
      if (timer) window.clearTimeout(timer);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response;
    }, function (error) {
      if (timer) window.clearTimeout(timer);
      throw error;
    });
  }
  // The backend sleeps when idle. A first request wakes it up before somebody writes.
  var warmed = false;
  function prewarm() {
    if (warmed) return;
    warmed = true;
    try { fetch(API_BASE + '/api/health').catch(function () { warmed = false; }); } catch (e) { warmed = false; }
  }

  var EMAIL_RE = /[^\s@<>(),;:]+@[^\s@<>(),;:]+\.[^\s@<>(),;:.]{2,}/;
  function parseContact(value) {
    var text = String(value || '').trim();
    var email = (text.match(EMAIL_RE) || [''])[0];
    var rest = email ? text.replace(email, ' ') : text;
    var phone = rest.replace(/\D/g, '').length >= 6 ? rest.replace(/[^\d+()\/\s.-]/g, ' ').replace(/\s+/g, ' ').trim() : '';
    return { email: email, phone: phone };
  }
  function splitName(value) {
    var parts = String(value || '').trim().split(/\s+/).filter(Boolean);
    return { firstName: parts[0] || '', lastName: parts.slice(1).join(' ') };
  }
  function sendLead(fields) {
    return postJson('/api/lead', Object.assign({ consent: true, language: LANG }, fields));
  }
  function markInvalid(input, invalid) {
    if (!input) return;
    if (invalid) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  }
  function showNote(node, text) {
    if (!node) return;
    node.textContent = text || '';
    node.hidden = !text;
  }

  if (!UI) return;

  /* ---------- Shared state: industry ---------- */
  var ind = 0;
  var indListeners = [];
  function setInd(index, reveal) {
    ind = Math.max(0, Math.min(IND.length - 1, index));
    $$('[data-ind]').forEach(function (chip) {
      chip.setAttribute('aria-pressed', String(Number(chip.getAttribute('data-ind')) === ind));
    });
    indListeners.forEach(function (fn) { fn(); });
    if (reveal) {
      var target = document.getElementById('leistungen');
      if (target) target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }
  $$('[data-ind]').forEach(function (chip) {
    chip.addEventListener('click', function () { setInd(Number(chip.getAttribute('data-ind'))); });
  });
  $$('[data-ind-go]').forEach(function (btn) {
    btn.addEventListener('click', function () { setInd(Number(btn.getAttribute('data-ind-go')), true); });
  });

  /* ---------- Phone demo ---------- */
  (function () {
    var itemsBox = $('[data-p-items]');
    if (!itemsBox || !IND.length) return;
    var P = UI.p;
    var clockEl = $('[data-p-clock]'), barsEl = $('[data-p-bars]'), titleEl = $('[data-p-title]'), subEl = $('[data-p-sub]');
    var stepEl = $('[data-p-step]'), capEl = $('[data-p-caption]');
    var playBtn = $('[data-p-play]'), prevBtn = $('[data-p-prev]'), nextBtn = $('[data-p-next]');
    var tabs = $$('[data-svc]');
    var phone = $('.vc-phone');

    function item(kind, lines, opts) { return Object.assign({ k: kind, lines: lines }, opts || {}); }
    function build(I) {
      var f = function (text) { return fmt(text, I); };
      var hero = function () { return item('hero', [[I.firm, 'small'], [I.heroTitle, 'head'], [I.heroSub, 'grey']]); };
      var lead = function (border, title, meta, status, chip, fresh) {
        return item('lead', [[title, 'strong'], [meta, 'grey'], [status, 'chip', chip]], { b: border, fresh: fresh });
      };
      var bars = function (a, b, c) { return item('card', [['', 'bar', a], ['', 'bar', b], ['', 'bar', c]]); };
      var boxes = function (a, b, c) {
        return item('row3', [[P.st_new + ' ' + a, 'box'], [P.st_cb + ' ' + b, 'box'], [P.st_wip + ' ' + c, 'box']]);
      };
      var input = function () { return item('input', [[P.write_msg]]); };
      var n1 = function (fresh) { return item('note', [[I.n1[0], 'small'], [P.confirm_sent, 'strong'], [I.n1[1], 'grey']], { fresh: fresh }); };
      var n2 = function (fresh) { return item('note', [[P.reminder_head, 'small'], [I.n2[0], 'strong'], [I.n2[1], 'grey']], { fresh: fresh }); };
      var L = I.crm;
      return [
        { title: ['', P.google, P.site, P.site], sub: ['', P.search, P.service_page, P.request], clock: '21:45', steps: [
          { cap: f(P.cap_search), items: [
            item('search', [[I.query]]),
            item('card', [[P.site + ' › ' + I.path, 'grey'], [I.resTitle, 'blue'], [I.resSnip, 'grey']], { b: 'acc' }),
            bars('45%', '80%', '62%'),
            bars('38%', '70%', '55%')] },
          { cap: f(P.cap_land), items: [
            hero(), item('btnW', [[P.btn_request]]), item('btnO', [[P.btn_wa]]), item('card', [[P.how, 'strong'], [I.proc, 'grey']])] },
          { cap: f(P.cap_sent), clock: '21:47', items: [
            hero(), item('sheet', [[P.your_request, 'small'], [I.req, 'strong'], [P.sent_at, 'chip', 'acc']], { fresh: true })] }] },
        { title: ['', I.firm], sub: ['', P.bot_sub], clock: '21:47', steps: [
          { cap: f(P.cap_chat1), items: [item('me', [[I.q1]], { fresh: true }), input()] },
          { cap: f(P.cap_chat2), items: [item('me', [[I.q1]]), item('bot', [[I.a1]], { fresh: true }), input()] },
          { cap: f(P.cap_chat3), clock: '21:48', items: [item('me', [[I.q1]]), item('bot', [[I.a1]]), item('me', [[I.q2]], { fresh: true }), input()] },
          { cap: f(P.cap_chat4), clock: '21:48', items: [item('bot', [[I.a1]]), item('me', [[I.q2]]), item('bot', [[I.a2]], { fresh: true }), item('ok', [[P.sent_to_you]], { fresh: true }), input()] }] },
        { title: ['', P.crm_title], sub: ['', I.firm], clock: '8:00', steps: [
          { cap: f(P.cap_crm1), items: [
            boxes(1, 1, 1),
            lead('acc', L[0][0], L[0][1], P.st_new, 'acc'), lead('fg', L[1][0], L[1][1], P.st_cb_open, 'fg'), lead('g1', L[2][0], L[2][1], P.st_wip, 'ln')] },
          { cap: f(P.cap_crm2), items: [
            boxes(2, 1, 1),
            lead('acc', I.crmNew[0], I.crmNew[1], P.st_new, 'acc', true), lead('acc', L[0][0], L[0][1], P.st_new, 'acc'), lead('fg', L[1][0], L[1][1], P.st_cb_open, 'fg')] },
          { cap: f(P.cap_crm3), clock: '8:20', items: [
            boxes(1, 1, 2),
            lead('g1', I.crmNew[0], I.crmDone, P.st_wip, 'ln', true), lead('acc', L[0][0], L[0][1], P.st_new, 'acc'), lead('fg', L[1][0], L[1][1], P.st_cb_open, 'fg')] }] },
        { title: ['', P.notif_title], sub: ['', P.notif_sub], clock: '21:48', steps: [
          { cap: f(P.cap_auto1), items: [n1(true)] },
          { cap: f(P.cap_auto2), clock: '9:00', items: [n2(true), n1(false)] },
          { cap: I.n3cap, clock: '10:00', items: [item('note', [[I.n3[0], 'small'], [I.n3[1], 'strong'], [I.n3[2], 'grey']], { fresh: true }), n2(false), n1(false)] }] }
      ];
    }
    var cache = {};
    function scenes() { return cache[ind] || (cache[ind] = build(IND[ind])); }

    var state = { svc: 0, sp: 0, playing: false };
    var timer = null;
    var drawn = '';

    function node(it) {
      var box = el('div', 'ph-i ph-' + it.k + (it.b ? ' b-' + it.b : '') + (it.fresh ? ' ph-fresh' : ''));
      it.lines.forEach(function (line) {
        var kind = line[1];
        var span = el('span', kind ? 'l-' + kind : '', kind === 'bar' ? '' : line[0]);
        if (kind === 'chip') span.className += ' c-' + line[2];
        if (kind === 'bar') span.style.width = line[2];
        box.appendChild(span);
      });
      return box;
    }
    function render() {
      var scene = scenes()[state.svc];
      var count = scene.steps.length;
      var ix = Math.min(state.sp, count - 1);
      var step = scene.steps[ix];
      var key = ind + ':' + state.svc + ':' + ix;
      if (key !== drawn) {
        drawn = key;
        clockEl.textContent = step.clock || scene.clock;
        titleEl.textContent = scene.title[Math.min(ix + 1, scene.title.length - 1)] || scene.title[0];
        subEl.textContent = scene.sub[Math.min(ix + 1, scene.sub.length - 1)] || scene.sub[0];
        fill(barsEl, scene.steps.map(function (unused, i) { return el('span', i <= ix ? 'on' : ''); }));
        fill(itemsBox, step.items.map(node));
        stepEl.textContent = fmt(UI.step, { n: ix + 1, m: count });
        capEl.textContent = step.cap;
      }
      playBtn.textContent = state.playing ? UI.pause : ix >= count - 1 ? UI.again : UI.play;
      tabs.forEach(function (tab) {
        tab.setAttribute('aria-pressed', String(Number(tab.getAttribute('data-svc')) === state.svc));
      });
    }
    function stop() { window.clearTimeout(timer); timer = null; }
    function tick() {
      if (state.sp >= scenes()[state.svc].steps.length - 1) { stop(); state.playing = false; render(); return; }
      state.sp += 1;
      render();
      timer = window.setTimeout(tick, 2600);
    }
    function run(vals) {
      stop();
      Object.assign(state, { sp: 0, playing: true }, vals);
      render();
      timer = window.setTimeout(tick, 2200);
    }
    function set(vals) {
      stop();
      Object.assign(state, { playing: false }, vals);
      render();
    }
    function reveal() {
      if (!phone) return;
      var rect = phone.getBoundingClientRect(), vh = window.innerHeight || 0;
      if (rect.top > vh * 0.7 || rect.bottom < vh * 0.3) phone.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () { run({ svc: Number(tab.getAttribute('data-svc')) }); reveal(); });
    });
    playBtn.addEventListener('click', function () {
      var last = scenes()[state.svc].steps.length - 1;
      if (state.playing) set({});
      else if (state.sp >= last) run({});
      else { stop(); state.playing = true; render(); timer = window.setTimeout(tick, 500); }
    });
    prevBtn.addEventListener('click', function () { set({ sp: Math.max(0, state.sp - 1) }); });
    nextBtn.addEventListener('click', function () { set({ sp: Math.min(scenes()[state.svc].steps.length - 1, state.sp + 1) }); });
    indListeners.push(function () { set({ sp: 0 }); });
    render();
  })();

  /* ---------- Package configurator and selection ---------- */
  var pick = { pkg: null, context: '' };
  var pickBox = $('[data-pick-box]');
  var leadForm = $('[data-lead-form]');
  function pkgLine(index) { return PKG[index].price + ', ' + PKG[index].sub; }
  function renderPick() {
    if (!pickBox) return;
    var hasPkg = typeof pick.pkg === 'number';
    pickBox.hidden = !hasPkg && !pick.context;
    var nameEl = $('[data-pick-name]', pickBox), priceEl = $('[data-pick-price]', pickBox);
    if (hasPkg) {
      nameEl.textContent = PKG[pick.pkg].name;
      priceEl.textContent = ', ' + pkgLine(pick.pkg) + (pick.context ? ' · ' + pick.context : '');
    } else {
      nameEl.textContent = pick.context;
      priceEl.textContent = '';
    }
  }
  function choosePkg(index) {
    pick.pkg = index;
    var select = leadForm && leadForm.elements.interest;
    if (select && select.options[index]) select.selectedIndex = index;
    renderPick();
  }
  $$('[data-pick]').forEach(function (link) {
    link.addEventListener('click', function () { choosePkg(Number(link.getAttribute('data-pick'))); });
  });
  $$('[data-context]').forEach(function (link) {
    link.addEventListener('click', function () { pick.context = link.getAttribute('data-context') || ''; renderPick(); });
  });

  (function () {
    var opts = $$('[data-opt]');
    if (!opts.length || PKG.length < 3) return;
    var cfg = {};
    opts.forEach(function (btn) { cfg[btn.getAttribute('data-opt')] = btn.getAttribute('aria-checked') === 'true'; });
    var hints = {};
    (DATA.opts || []).forEach(function (opt) { hints[opt.key] = opt.hint; });
    function current() { return cfg.crm || cfg.auto ? 2 : cfg.ki ? 1 : 0; }
    function render() {
      var pk = current();
      opts.forEach(function (btn) {
        var key = btn.getAttribute('data-opt');
        var implied = !cfg[key] && key === 'ki' && pk === 2;
        btn.setAttribute('aria-checked', String(!!cfg[key] || implied));
        var hint = $('[data-opt-hint]', btn);
        if (hint) hint.textContent = implied ? UI.implied : hints[key] || hint.textContent;
      });
      $('[data-pkg-name]').textContent = PKG[pk].name;
      $('[data-pkg-price]').textContent = PKG[pk].price;
      $('[data-pkg-sub]').textContent = PKG[pk].sub;
      $('[data-pkg-note]').textContent = PKG[pk].note;
    }
    opts.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-opt');
        cfg[key] = !cfg[key];
        render();
      });
    });
    var choose = $('[data-choose]');
    if (choose) choose.addEventListener('click', function () { choosePkg(current()); });
    render();
  })();

  /* ---------- Request timeline: with and without a system ---------- */
  (function () {
    var stage = $('.vd-stage');
    var logEl = $('[data-d-thread]');
    if (!stage || !logEl || !IND.length) return;
    var D = UI.d;
    var TIMES = ['21:47', '21:48', '21:52', '8:00'];
    var stops = $$('[data-d-stop]');
    var modeBtns = $$('[data-d-mode]');
    var playBtn = $('[data-d-play]'), playLabel = $('[data-d-play-label]'), nextBtn = $('[data-d-next]');
    var hintEl = $('[data-d-hint]'), threadTitle = $('[data-d-thread-title]');
    var cardKind = $('[data-d-card-kind]'), cardTitle = $('[data-d-card-title]'), badge = $('[data-d-badge]');
    var fieldsEl = $('[data-d-fields]'), barEls = $$('[data-d-bars] span');
    var statusEl = $('[data-d-status]'), statusSub = $('[data-d-status-sub]'), factsTitle = $('[data-d-facts-title]');
    var ctaMit = $('[data-d-cta-mit]'), ctaOhne = $('[data-d-cta-ohne]');

    function build(I) {
      var f = function (text) { return fmt(text, I); };
      var pairs = function (rows) { return rows.map(function (row) { return [f(row[0]), f(row[1])]; }); };
      return {
        titles: { mit: D.titles_mit.map(f), ohne: D.titles_ohne.map(f) },
        status: { mit: pairs(D.status_mit), ohne: pairs(D.status_ohne) },
        mit: [
          { t: 0, who: 'sys', text: D.sys_chat, d: 700 },
          { t: 0, who: 'kundin', label: I.who, text: I.k1, fill: [0], status: 0, d: 1500 },
          { t: 0, who: 'typing', d: 1000 },
          { t: 0, who: 'bot', label: D.bot, text: I.b1, answered: true, d: 1900 },
          { t: 1, who: 'kundin', label: I.who, text: I.k2, fill: [1, 2], d: 1500 },
          { t: 1, who: 'typing', d: 900 },
          { t: 1, who: 'bot', label: D.bot, text: I.b2, d: 1900 },
          { t: 1, who: 'kundin', label: I.who, text: I.k3, fill: [3, 4], status: 1, d: 1600 },
          { t: 1, who: 'bot', label: D.bot, text: I.b3, d: 2200 },
          { t: 2, who: 'sys', text: f(D.sys_chan), d: 800 },
          { t: 2, who: 'note', label: D.msg_to_you, text: I.sum, status: 2, d: 2400 },
          { t: 2, who: 'ok', text: f(D.confirm_to), d: 1700 },
          { t: 3, who: 'sys', text: f(D.sys_morning), d: 800 },
          { t: 3, who: 'note', label: D.your_callback, text: D.callback_text, status: 3, d: 2000 },
          { t: 3, who: 'ok', text: I.ready, d: 0 }
        ],
        ohne: [
          { t: 0, who: 'sys', text: f(D.sys_phone), d: 700 },
          { t: 0, who: 'note', label: D.tel, text: D.incoming, status: 0, d: 1600 },
          { t: 0, who: 'bad', text: f(D.nobody), d: 1900 },
          { t: 1, who: 'sys', text: D.sys_site, d: 800 },
          { t: 1, who: 'note', label: D.contact_page, text: I.contact, status: 1, d: 2000 },
          { t: 1, who: 'bad', text: f(D.closes_page), d: 1700 },
          { t: 2, who: 'sys', text: D.sys_google, d: 800 },
          { t: 2, who: 'note', label: D.next_result, text: f(D.goes_other), status: 2, d: 2200 },
          { t: 3, who: 'sys', text: f(D.sys_morning), d: 800 },
          { t: 3, who: 'note', label: D.tel, text: D.missed, status: 3, d: 1800 },
          { t: 3, who: 'bad', text: D.unknown_who, d: 0 }
        ]
      };
    }
    var cache = {};
    function demo() { return cache[ind] || (cache[ind] = build(IND[ind])); }

    var state = { mode: 'mit', beat: 1, playing: false };
    var timer = null;
    var drawnKey = '', drawnBeat = -1;

    function script() { return demo()[state.mode]; }
    function clamp() { state.beat = Math.max(0, Math.min(state.beat, script().length - 1)); }
    function message(entry, fresh) {
      var typing = entry.who === 'typing';
      var box = el('div', 'dm-' + entry.who + (fresh && !typing ? ' dm-new' : ''));
      if (typing) box.setAttribute('data-typing', '');
      if (entry.label) box.appendChild(el('span', 'dm-lab', entry.label));
      box.appendChild(document.createTextNode(typing ? D.typing : entry.text));
      return box;
    }
    function renderThread(sc) {
      var key = ind + ':' + state.mode;
      var from = 0;
      if (key === drawnKey && state.beat === drawnBeat) return;
      if (key === drawnKey && state.beat > drawnBeat) {
        from = drawnBeat + 1;
        $$('[data-typing]', logEl).forEach(function (n) { n.remove(); });
        $$('.dm-new', logEl).forEach(function (n) { n.classList.remove('dm-new'); });
      } else {
        fill(logEl, []);
      }
      for (var j = from; j <= state.beat; j += 1) {
        if (sc[j].who === 'typing' && j !== state.beat) continue;
        logEl.appendChild(message(sc[j], j === state.beat));
      }
      drawnKey = key;
      drawnBeat = state.beat;
    }
    function render() {
      clamp();
      var I = IND[ind], data = demo(), sc = script();
      var mit = state.mode === 'mit';
      var beat = state.beat, t = sc[beat].t, done = beat >= sc.length - 1;

      stage.setAttribute('data-mode', state.mode);
      modeBtns.forEach(function (btn) { btn.setAttribute('aria-pressed', String(btn.getAttribute('data-d-mode') === state.mode)); });
      playBtn.setAttribute('data-playing', String(state.playing));
      playLabel.textContent = state.playing ? UI.pause : done ? UI.d_again : UI.d_play;

      stops.forEach(function (stopBtn, i) {
        var title = data.titles[state.mode][i];
        stopBtn.setAttribute('data-s', i === t ? 'cur' : i < t ? 'past' : 'next');
        stopBtn.setAttribute('aria-pressed', String(i === t));
        stopBtn.setAttribute('aria-label', fmt(D.rail_aria, { t: TIMES[i], title: title }));
        var label = $('.vd-railtitle', stopBtn);
        if (label) label.textContent = title;
      });
      hintEl.hidden = !(beat <= 1 && !state.playing);
      threadTitle.textContent = mit ? D.thread_mit : D.thread_ohne;
      renderThread(sc);

      var filled = {}, statusIx = 0, answered = false;
      sc.forEach(function (entry, j) {
        if (j > beat) return;
        (entry.fill || []).forEach(function (k) { filled[k] = j; });
        if (typeof entry.status === 'number') statusIx = entry.status;
        if (entry.answered) answered = true;
      });
      var count = Object.keys(filled).length;

      cardKind.textContent = mit ? D.kind_mit : I.phone;
      cardTitle.textContent = mit ? I.card : D.title_ohne;
      badge.textContent = TIMES[t];
      fill(fieldsEl, I.fields.map(function (name, i) {
        var has = mit && (i in filled);
        var row = el('div', has && filled[i] === beat ? 'fill' : '');
        row.appendChild(el('dt', '', name));
        row.appendChild(el('dd', has ? 'has' : '', has ? I.values[i] : mit ? D.pending : D.unknown));
        return row;
      }));
      barEls.forEach(function (bar, i) { bar.classList.toggle('on', i <= t); });
      statusEl.textContent = data.status[state.mode][statusIx][0];
      statusSub.textContent = data.status[state.mode][statusIx][1];

      factsTitle.textContent = mit ? D.facts_mit : D.facts_ohne;
      var facts = mit ? [
        [answered ? D.f_under_min : '…', D.f_first_answer, answered ? '' : 'dim'],
        [fmt(D.f_of5, { n: count }), D.f_details, count === 5 ? 'hl' : ''],
        [D.f_zero_min, D.f_evening, '']
      ] : [
        [beat >= 2 ? D.f_none : '…', fmt(D.f_answer_for, I), beat >= 2 ? '' : 'dim'],
        [fmt(D.f_of5, { n: 0 }), D.f_details, ''],
        [done ? D.f_lost : D.f_open, D.f_order, done ? '' : 'dim']
      ];
      facts.forEach(function (fact, i) {
        var n = $('[data-d-fact-n="' + i + '"]'), l = $('[data-d-fact-l="' + i + '"]');
        n.textContent = fact[0];
        n.setAttribute('data-c', fact[2]);
        l.textContent = fact[1];
      });
      ctaMit.hidden = !mit;
      ctaOhne.hidden = mit;
    }
    function stop() { window.clearTimeout(timer); timer = null; }
    function tick() {
      var sc = script();
      if (state.beat >= sc.length - 1) { stop(); state.playing = false; render(); return; }
      state.beat += 1;
      render();
      timer = window.setTimeout(tick, sc[state.beat].d || 1500);
    }
    function go(vals, autoplay) {
      stop();
      Object.assign(state, { playing: !!autoplay }, vals);
      render();
      if (autoplay) timer = window.setTimeout(tick, 700);
    }
    playBtn.addEventListener('click', function () {
      var sc = script();
      stop();
      if (state.playing) { state.playing = false; render(); return; }
      var done = state.beat >= sc.length - 1;
      state.playing = true;
      if (done) state.beat = 0;
      render();
      timer = window.setTimeout(tick, done ? 700 : 400);
    });
    nextBtn.addEventListener('click', function () {
      go({ beat: state.beat >= script().length - 1 ? 0 : state.beat + 1 });
    });
    modeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () { go({ mode: btn.getAttribute('data-d-mode'), beat: 1 }); });
    });
    stops.forEach(function (stopBtn, i) {
      stopBtn.addEventListener('click', function () {
        var last = 0;
        script().forEach(function (entry, j) { if (entry.t === i) last = j; });
        go({ beat: last });
      });
    });
    ctaOhne.addEventListener('click', function () { go({ mode: 'mit', beat: 0 }, true); });
    indListeners.push(function () { go({ beat: 1 }); });
    render();
  })();

  /* ---------- Forms ---------- */
  var F = UI.form;

  (function () {
    var form = $('[data-check-form]');
    if (!form) return;
    var note = $('[data-check-note]');
    var button = $('button[type="submit"]', form);
    var sent = false;
    form.addEventListener('focusin', prewarm);
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (sent || button.disabled) return;
      var site = form.elements.website, mail = form.elements.email;
      var url = site.value.trim(), email = mail.value.trim();
      var badSite = !/^[^\s]+\.[^\s.]{2,}/.test(url);
      var badMail = !EMAIL_RE.test(email);
      markInvalid(site, badSite);
      markInvalid(mail, !badSite && badMail);
      if (badSite) { showNote(note, F.v_site); site.focus(); return; }
      if (badMail) { showNote(note, F.v_email); mail.focus(); return; }
      button.disabled = true;
      showNote(note, F.sending);
      sendLead({
        firstName: '', lastName: '', phone: '', email: email,
        source: F.src_check, website: url, message: F.lbl_site + ': ' + url
      }).then(function () {
        sent = true;
        button.textContent = F.check_done;
        showNote(note, F.check_ok);
      }, function () {
        button.disabled = false;
        showNote(note, F.err);
      });
    });
  })();

  (function () {
    if (!leadForm) return;
    var note = $('[data-lead-note]');
    var button = $('button[type="submit"]', leadForm);
    leadForm.addEventListener('focusin', prewarm);
    leadForm.addEventListener('submit', function (event) {
      event.preventDefault();
      if (button.disabled) return;
      var f = leadForm.elements;
      var name = f.name.value.trim();
      var contact = parseContact(f.contact.value);
      var badName = !name, badContact = !contact.email && !contact.phone;
      markInvalid(f.name, badName);
      markInvalid(f.contact, !badName && badContact);
      if (badName) { showNote(note, F.v_name); f.name.focus(); return; }
      if (badContact) { showNote(note, F.v_contact); f.contact.focus(); return; }
      if (!f.consent.checked) { showNote(note, F.v_consent); f.consent.focus(); return; }

      var interest = f.interest.value;
      var lines = [F.lbl_interest + ': ' + interest];
      if (typeof pick.pkg === 'number') lines.push(F.lbl_pick + ': ' + PKG[pick.pkg].name + ', ' + pkgLine(pick.pkg));
      if (pick.context) lines.push(F.lbl_context + ': ' + pick.context);
      var text = f.message.value.trim();
      if (text) lines.push('', text);

      button.disabled = true;
      showNote(note, F.sending);
      sendLead(Object.assign(splitName(name), {
        phone: contact.phone, email: contact.email, source: F.src_form,
        interest: interest, message: lines.join('\n').slice(0, 2000)
      })).then(function () {
        leadForm.reset();
        pick.pkg = null;
        pick.context = '';
        renderPick();
        button.disabled = false;
        showNote(note, F.ok);
      }, function () {
        button.disabled = false;
        showNote(note, F.err);
      });
    });
  })();

  /* ---------- Chat ---------- */
  (function () {
    var chat = $('#ax-chat');
    if (!chat) return;
    var C = UI.chat;
    var panel = $('.chat-panel', chat), toggle = $('[data-chat-toggle]', chat), toggleLabel = $('[data-chat-toggle-label]', chat);
    var body = $('[data-chat-body]', chat), logEl = $('[data-chat-log]', chat), typingEl = $('[data-chat-typing]', chat);
    var chipsEl = $('[data-chat-chips]', chat), leadEl = $('[data-chat-lead]', chat), inputForm = $('[data-chat-form]', chat);
    var input = inputForm.elements.q, sendBtn = $('button', inputForm);
    var callbackLabel = $('button[type="submit"]', leadEl).textContent;

    var STORE = 'aionex_chat_v2', SESSION = 'aionex_chat_session', LEAD_SENT = 'aionex_chat_lead_sent';
    var messages = [];
    var stage = 'start';
    var busy = false;
    var askTimer = null;

    function clean(list) {
      if (!Array.isArray(list)) return [];
      return list.filter(function (m) {
        return m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim();
      }).map(function (m) { return { role: m.role, content: m.content.trim().slice(0, 2000) }; });
    }
    function save() { store(STORE, JSON.stringify(messages.slice(-60))); }
    function sessionId() {
      var id = store(SESSION);
      if (!id) {
        id = (window.crypto && window.crypto.randomUUID) ? window.crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
        store(SESSION, id);
      }
      return id;
    }
    function scrollDown() { body.scrollTop = body.scrollHeight; }
    function bubble(role, text, fresh) {
      var node = el('div', (role === 'user' ? 'me' : 'bot') + (fresh ? ' new' : ''), text);
      logEl.appendChild(node);
      scrollDown();
      return node;
    }
    function push(role, text, keep) {
      if (keep !== false) { messages.push({ role: role, content: text }); save(); }
      return bubble(role, text, true);
    }
    function setTyping(on) { typingEl.hidden = !on; scrollDown(); }
    function setBusy(on) {
      busy = on;
      input.disabled = on;
      sendBtn.disabled = on;
    }
    function setStage(next) {
      stage = next;
      leadEl.hidden = stage !== 'form';
      var chips = [];
      if (stage === 'start') {
        chips = C.qa.map(function (qa, i) { return { label: qa.q, go: function () { ask(i); } }; });
      } else if (stage === 'offer') {
        chips = [{ label: C.yes, go: function () { openLead(C.yes); } }, { label: C.more, go: function () { setStage('start'); } }];
      } else if (stage === 'ai') {
        chips = [{ label: callbackLabel, go: function () { openLead(callbackLabel); } }, { label: C.more, go: function () { setStage('start'); } }];
      } else if (stage === 'done') {
        chips = [{ label: C.more, go: function () { setStage('start'); } }];
      }
      fill(chipsEl, chips.map(function (chip) {
        var btn = el('button', '', chip.label);
        btn.type = 'button';
        btn.addEventListener('click', chip.go);
        return btn;
      }));
      scrollDown();
    }
    function ask(i) {
      if (busy) return;
      window.clearTimeout(askTimer);
      push('user', C.qa[i].q);
      setTyping(true);
      setStage('wait');
      askTimer = window.setTimeout(function () {
        setTyping(false);
        push('assistant', C.qa[i].a);
        push('assistant', C.offer);
        setStage('offer');
      }, 1100);
    }
    function openLead(label) {
      push('user', label);
      push('assistant', C.where);
      setStage('form');
      var first = leadEl.elements.name;
      if (first) first.focus();
    }

    /* Real assistant: free text goes to the backend and streams back. */
    function payloadMessages() {
      var merged = [];
      messages.slice(-30).forEach(function (m) {
        var last = merged[merged.length - 1];
        if (last && last.role === m.role) last.content = (last.content + '\n\n' + m.content).slice(0, 2000);
        else merged.push({ role: m.role, content: m.content });
      });
      while (merged.length && merged[0].role !== 'user') merged.shift();
      return merged;
    }
    function readStream(response, onText) {
      var reader = response.body.getReader();
      var decoder = new TextDecoder();
      var buffer = '';
      function step() {
        return reader.read().then(function (chunk) {
          if (chunk.done) return undefined;
          buffer += decoder.decode(chunk.value, { stream: true });
          var lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (var i = 0; i < lines.length; i += 1) {
            if (lines[i].indexOf('data: ') !== 0) continue;
            var event;
            try { event = JSON.parse(lines[i].slice(6)); } catch (e) { continue; }
            if (event.error) throw new Error(event.error);
            if (event.done) return undefined;
            if (event.content) onText(event.content);
          }
          return step();
        });
      }
      return step();
    }
    function requestChat(attempt) {
      return postJson('/api/chat', { messages: payloadMessages(), sessionId: sessionId(), language: LANG }, 60000)
        .then(function (response) {
          if (!response.body) throw new Error('no stream');
          return response;
        })
        .catch(function (error) {
          if (attempt >= 2) throw error;
          warmed = false;
          prewarm();
          return new Promise(function (resolve) { window.setTimeout(resolve, 2000); }).then(function () { return requestChat(attempt + 1); });
        });
    }
    function sendFree(text) {
      var content = text.trim();
      if (!content || busy) return;
      window.clearTimeout(askTimer);
      setBusy(true);
      input.value = '';
      push('user', content);
      autoLead();
      setTyping(true);
      setStage('wait');
      var reply = '';
      var node = null;
      requestChat(1).then(function (response) {
        return readStream(response, function (part) {
          reply += part;
          if (!node) { setTyping(false); node = bubble('assistant', '', true); }
          node.textContent = reply;
          scrollDown();
        });
      }).then(function () {
        if (!reply.trim()) throw new Error('empty reply');
        messages.push({ role: 'assistant', content: reply.trim() });
        save();
      }).catch(function () {
        if (node) node.remove();
        push('assistant', C.fail, false);
      }).then(function () {
        setTyping(false);
        setBusy(false);
        setStage('ai');
        if (window.matchMedia && window.matchMedia('(hover: hover)').matches) input.focus();
      });
    }
    // If a visitor writes both e-mail and phone into the chat, pass the request on once.
    function autoLead() {
      var id = sessionId();
      if (store(LEAD_SENT + ':' + id)) return;
      var transcript = messages.filter(function (m) { return m.role === 'user'; }).map(function (m) { return m.content; }).join('\n');
      var contact = parseContact(transcript);
      if (!contact.email || !contact.phone) return;
      store(LEAD_SENT + ':' + id, new Date().toISOString());
      sendLead({
        firstName: '', lastName: '', phone: contact.phone, email: contact.email, source: 'AI Chat',
        message: transcript.slice(-1800)
      }).catch(function () { store(LEAD_SENT + ':' + id, null); });
    }

    inputForm.addEventListener('submit', function (event) {
      event.preventDefault();
      sendFree(input.value);
    });
    leadEl.addEventListener('submit', function (event) {
      event.preventDefault();
      var button = $('button[type="submit"]', leadEl);
      if (button.disabled) return;
      var f = leadEl.elements;
      var name = f.name.value.trim();
      var contact = parseContact(f.contact.value);
      markInvalid(f.name, !name);
      markInvalid(f.contact, !!name && !contact.email && !contact.phone);
      if (!name) { f.name.focus(); return; }
      if (!contact.email && !contact.phone) { f.contact.focus(); return; }
      button.disabled = true;
      var transcript = messages.map(function (m) { return (m.role === 'user' ? '> ' : '') + m.content; }).join('\n');
      sendLead(Object.assign(splitName(name), {
        phone: contact.phone, email: contact.email, source: UI.form.src_chat, message: transcript.slice(-1800)
      })).then(function () {
        store(LEAD_SENT + ':' + sessionId(), new Date().toISOString());
        leadEl.reset();
        push('assistant', C.thanks);
      }, function () {
        push('assistant', C.lead_fail, false);
      }).then(function () {
        button.disabled = false;
        setStage('done');
      });
    });

    function setOpen(open) {
      chat.setAttribute('data-open', String(open));
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      toggleLabel.textContent = open ? C.close : C.open;
      if (open) {
        chat.setAttribute('data-seen', 'true');
        try { window.sessionStorage.setItem('aionex-chat-seen', '1'); } catch (e) { /* ignore */ }
        prewarm();
        scrollDown();
        if (window.matchMedia && window.matchMedia('(hover: hover)').matches) input.focus();
      }
    }
    toggle.addEventListener('click', function () { setOpen(panel.hidden); });
    toggle.addEventListener('pointerenter', prewarm);
    $$('[data-chat-open]').forEach(function (btn) { btn.addEventListener('click', function () { setOpen(true); }); });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !panel.hidden) { setOpen(false); toggle.focus(); }
    });

    try { messages = clean(JSON.parse(store(STORE) || '[]')); } catch (e) { messages = []; store(STORE, null); }
    try { if (window.sessionStorage.getItem('aionex-chat-seen')) chat.setAttribute('data-seen', 'true'); } catch (e) { /* ignore */ }
    bubble('assistant', C.hello, false);
    messages.forEach(function (m) { bubble(m.role, m.content, false); });
    var last = messages[messages.length - 1];
    setStage(!last ? 'start' : last.content === C.offer ? 'offer' : 'ai');
  })();

  if ('requestIdleCallback' in window) window.requestIdleCallback(prewarm, { timeout: 4000 });
  else window.setTimeout(prewarm, 2500);
})();
