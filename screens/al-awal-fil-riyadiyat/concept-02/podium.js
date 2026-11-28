// Concept 02: language, theme, the board (tabs + counting marks), today's challenge, the forms and the phone menu.
// A plain script, so it runs when index.html is opened straight from disk. The page reads whole without it.
(function () {
  const root = document.documentElement;
  root.classList.add('js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };
  const en = () => root.lang === 'en';
  const num = n => en() ? String(n) : String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

  /* ---------- language ---------- */
  function setLang(lang) {
    const toEn = lang === 'en';
    root.lang = toEn ? 'en' : 'ar';
    root.dir = toEn ? 'ltr' : 'rtl';
    document.querySelectorAll('[data-en]').forEach(el => {
      if (el.dataset.ar === undefined) el.dataset.ar = el.textContent;
      el.textContent = toEn ? el.dataset.en : el.dataset.ar;
    });
    ['aria-label', 'alt', 'content'].forEach(attr => {
      document.querySelectorAll(`[data-en-${attr}]`).forEach(el => {
        const keep = 'ar' + attr.replace(/-./g, m => m[1].toUpperCase()).replace(/^./, c => c.toUpperCase());
        if (el.dataset[keep] === undefined) el.dataset[keep] = el.getAttribute(attr) || '';
        el.setAttribute(attr, toEn ? el.getAttribute(`data-en-${attr}`) : el.dataset[keep]);
      });
    });
    const btn = document.querySelector('.lang-btn');
    if (btn) { btn.textContent = toEn ? 'ع' : 'EN'; btn.setAttribute('aria-label', toEn ? 'العربية' : 'English'); }
    document.querySelectorAll('.mark').forEach(m => showMark(m, +m.dataset.to));
    renderQuiz(false);
    tick();
    store.set('awal2-lang', lang);
  }

  /* ---------- theme ---------- */
  const themeBtn = document.querySelector('.theme-btn');
  const meta = document.querySelector('meta[name="theme-color"]');
  function showTheme() {
    const light = root.dataset.theme === 'light';
    themeBtn.setAttribute('aria-pressed', String(light));
    if (meta) meta.content = light ? '#f5f7fc' : '#0a1330';
  }
  themeBtn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    store.set('awal2-theme', root.dataset.theme);
    showTheme();
  });

  /* ---------- the board: tabs, and marks that count up once the board is seen ---------- */
  function showMark(m, v) {
    const of = +m.dataset.of;
    m.textContent = of === 100 ? num(v) : `${num(v)}/${num(of)}`;
  }
  function countUp(panel) {
    panel.querySelectorAll('.mark').forEach(m => {
      const to = +m.dataset.to;
      if (reduce) return showMark(m, to);
      const t0 = performance.now();
      const step = t => {
        const k = Math.min(1, (t - t0) / 900);
        showMark(m, Math.round(to * (1 - Math.pow(1 - k, 3))));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  const board = document.getElementById('board');
  const tabs = [...document.querySelectorAll('.tab')];
  let boardLive = false;
  function pick(tab, focus) {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
    if (boardLive) countUp(document.getElementById(tab.getAttribute('aria-controls')));
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', e => {
      const fwd = root.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
      const back = root.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
      const n = e.key === fwd ? i + 1 : e.key === back ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
      if (n === null) return;
      e.preventDefault();
      pick(tabs[(n + tabs.length) % tabs.length], true);
    });
  });
  pick(tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0]);

  /* ---------- today's challenge ---------- */
  const Q = [
    { lvl: ['السؤال ١ من ٣ · المتوسط', 'Question 1 of 3 · intermediate'],
      q: ['إذا كان ٢س − ٣ = ١١، فما قيمة س؟', 'If 2x − 3 = 11, what is x?'],
      opts: [['٤', '4'], ['٧', '7'], ['٨', '8'], ['١٤', '14']], a: 1,
      hint: ['أضف ٣ للطرفين أولًا.', 'Add 3 to both sides first.'],
      steps: [['٢س − ٣ = ١١', '2x − 3 = 11'], ['٢س = ١٤', '2x = 14'], ['س = ٧', 'x = 7']] },
    { lvl: ['السؤال ٢ من ٣ · الثانوي', 'Question 2 of 3 · secondary'],
      q: ['ما مشتقة ص = س³ − ٢س؟', 'What is the derivative of y = x³ − 2x?'],
      opts: [['٣س² − ٢', '3x² − 2'], ['٣س²', '3x²'], ['س² − ٢', 'x² − 2'], ['٣س − ٢', '3x − 2']], a: 0,
      hint: ['اشتق كل حدّ وحده.', 'Differentiate each term on its own.'],
      steps: [['مشتقة س³ هي ٣س²', 'the derivative of x³ is 3x²'], ['مشتقة ٢س هي ٢', 'the derivative of 2x is 2'], ['صَ = ٣س² − ٢', 'y′ = 3x² − 2']] },
    { lvl: ['السؤال ٣ من ٣ · القدرات', 'Question 3 of 3 · Qudurat'],
      q: ['٢، ٦، ١٨، ٥٤، … ما الحد التالي؟', '2, 6, 18, 54, … what comes next?'],
      opts: [['١٠٨', '108'], ['١٦٢', '162'], ['٧٢', '72'], ['٢١٦', '216']], a: 1,
      hint: ['قارن كل حدّ بالذي قبله.', 'Compare each term with the one before.'],
      steps: [['كل حد = السابق × ٣', 'each term = the one before × 3'], ['٥٤ × ٣ = ١٦٢', '54 × 3 = 162']] },
  ];
  const quiz = document.getElementById('quiz');
  const lvlEl = quiz.querySelector('.q__level'), qEl = quiz.querySelector('.q__text');
  const optsEl = quiz.querySelector('.q__opts'), outEl = quiz.querySelector('.q__out'), nextBtn = quiz.querySelector('.q__next');
  const clockEl = document.querySelector('.clock__t');
  const stepDots = [...document.querySelectorAll('.ch__steps li')];
  let qi = 0, picked = null, t0 = null, tEnd = null, timer = null;
  const L = pair => pair[en() ? 1 : 0];
  function tick() {
    const s = t0 === null ? 0 : Math.floor(((tEnd ?? performance.now()) - t0) / 1000);
    clockEl.textContent = num(String(Math.floor(s / 60)).padStart(2, '0')) + ':' + num(String(s % 60).padStart(2, '0'));
  }
  function startClock() {
    t0 = performance.now(); tEnd = null;
    clearInterval(timer); timer = setInterval(tick, 250); tick();
  }
  function renderQuiz(fresh) {
    const q = Q[qi];
    lvlEl.textContent = L(q.lvl);
    qEl.textContent = L(q.q);
    optsEl.replaceChildren(...q.opts.map((o, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'opt'; b.textContent = L(o);
      if (picked !== null) { b.disabled = true; if (i === q.a) b.classList.add('is-right'); else if (i === picked) b.classList.add('is-wrong'); }
      b.addEventListener('click', () => answer(i));
      return b;
    }));
    outEl.replaceChildren();
    if (picked !== null) {
      const right = picked === q.a;
      const v = document.createElement('p');
      v.className = 'verdict ' + (right ? 'ok' : 'no');
      const secs = Math.max(1, Math.round((tEnd - t0) / 1000));
      v.textContent = right ? (en() ? `Right, in ${secs} seconds.` : `صح! في ${num(secs)} ثانية.`) : (en() ? 'Not that one. ' : 'ليست هذه. ') + L(q.hint);
      const ol = document.createElement('ol');
      q.steps.forEach(s => { const li = document.createElement('li'); li.textContent = L(s); ol.append(li); });
      outEl.append(v, ol);
      nextBtn.hidden = false;
      nextBtn.textContent = qi === Q.length - 1 ? (en() ? 'Start again' : 'ابدأ من جديد') : (en() ? 'Next question' : 'السؤال التالي');
    } else nextBtn.hidden = true;
    stepDots.forEach((d, i) => { d.classList.toggle('is-on', i === qi); d.classList.toggle('is-done', i < qi); });
    if (fresh && challengeSeen) startClock();
  }
  function answer(i) {
    if (picked !== null) return;
    picked = i; tEnd = performance.now(); clearInterval(timer); tick();
    renderQuiz(false);
    outEl.querySelector('.verdict')?.focus?.();
  }
  nextBtn.addEventListener('click', () => {
    qi = (qi + 1) % Q.length; picked = null;
    renderQuiz(true);
    optsEl.querySelector('.opt')?.focus();
  });

  /* ---------- things that start when seen: the board's moment, the track, the challenge clock ---------- */
  let challengeSeen = false;
  const seen = (el, fn) => {
    if (!('IntersectionObserver' in window)) return fn();
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { fn(); io.disconnect(); } }), { threshold: 0.35 });
    io.observe(el);
  };
  seen(board, () => { boardLive = true; board.classList.add('is-live'); countUp(document.querySelector('.panel:not([hidden])')); });
  seen(document.getElementById('challenge'), () => { challengeSeen = true; if (picked === null) startClock(); });

  /* ---------- the two doors ---------- */
  const rules = {
    code: v => /^[A-Z0-9]{4}-?[A-Z0-9]{4}-?[A-Z0-9]{4}$/i.test(v.trim()),
    email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
    password: v => v.length > 0,
  };
  document.querySelectorAll('form[data-form]').forEach(form => {
    form.addEventListener('submit', e => {
      e.preventDefault();
      let first = null;
      form.querySelectorAll('input[name]').forEach(input => {
        const good = rules[input.name](input.value);
        input.setAttribute('aria-invalid', String(!good));
        document.getElementById(input.getAttribute('aria-describedby')).hidden = good;
        if (!good && !first) first = input;
      });
      form.querySelector('.ok').hidden = !!first;
      if (first) first.focus();
    });
  });

  /* ---------- the phone and tablet menu ---------- */
  const menuBtn = document.querySelector('.menu-btn'), sheet = document.getElementById('sheet');
  const setMenu = open => { sheet.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); document.body.style.overflow = open ? 'hidden' : ''; };
  menuBtn.addEventListener('click', () => setMenu(sheet.hidden));
  sheet.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) { setMenu(false); menuBtn.focus(); } });

  /* ---------- start ---------- */
  showTheme();
  renderQuiz(false);
  if (root.lang === 'en') setLang('en'); else tick();
  document.querySelector('.lang-btn').addEventListener('click', () => setLang(en() ? 'ar' : 'en'));
})();
