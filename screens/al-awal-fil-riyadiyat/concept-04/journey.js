// Concept 04: language, theme, the map's stops, the number machine, the forms and the menu.
// A plain script, so it runs when index.html is opened straight from disk. The page reads whole without it.
(function () {
  const root = document.documentElement;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };
  const en = () => root.lang === 'en';
  const num = n => en() ? String(n) : String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

  /* language */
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
    store.set('awal4-lang', lang);
    machine(false);
  }

  /* theme */
  const themeBtn = document.querySelector('.theme-btn');
  const meta = document.querySelector('meta[name="theme-color"]');
  const showTheme = () => {
    const dark = root.dataset.theme === 'dark';
    themeBtn.setAttribute('aria-pressed', String(dark));
    if (meta) meta.content = dark ? '#10172b' : '#fff7ec';
  };
  themeBtn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    store.set('awal4-theme', root.dataset.theme);
    showTheme();
  });

  /* the map: each stop is a tab; arrow keys walk the road */
  const stops = [...document.querySelectorAll('.stop')];
  function pick(tab, focus) {
    stops.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  stops.forEach((t, i) => {
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', e => {
      const fwd = root.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
      const back = root.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
      const n = e.key === fwd || e.key === 'ArrowUp' ? i + 1 : e.key === back || e.key === 'ArrowDown' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? stops.length - 1 : null;
      if (n === null) return;
      e.preventDefault();
      pick(stops[(n + stops.length) % stops.length], true);
    });
  });
  pick(stops.find(t => t.getAttribute('aria-selected') === 'true') || stops[0]);

  /* the number machine: feed x, pick a rule, watch y and the point on the plot */
  const RULES = {
    lin: { f: x => 2 * x + 3, max: 20, ar: '٢س + ٣', en: '2x + 3' },
    sq: { f: x => x * x, max: 64, ar: 'س²', en: 'x²' },
    dn: { f: x => 10 - x, max: 10, ar: '١٠ − س', en: '10 − x' },
  };
  const ruleBtns = [...document.querySelectorAll('.rule')];
  const xin = document.getElementById('xin');
  const box = document.querySelector('.machine');
  const curve = document.getElementById('p-curve'), dots = document.getElementById('p-dots'), now = document.getElementById('p-now');
  let rule = 'lin';
  const seen = new Set();
  const px = x => 40 + x * 37.5, py = y => 220 - (y / RULES[rule].max) * 200;
  function machine(turn) {
    const r = RULES[rule], x = +xin.value, y = r.f(x);
    document.getElementById('m-in').textContent = (en() ? 'x = ' : 'س = ') + num(x);
    document.getElementById('m-rule').textContent = en() ? r.en : r.ar;
    document.getElementById('m-out').textContent = (en() ? 'y = ' : 'ص = ') + num(y);
    let d = '';
    for (let t = 0; t <= 8.001; t += 0.25) d += (t ? 'L' : 'M') + px(t).toFixed(1) + ' ' + py(r.f(t)).toFixed(1);
    curve.setAttribute('d', d);
    seen.add(x);
    dots.replaceChildren(...[...seen].map(v => {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', px(v)); c.setAttribute('cy', py(r.f(v))); c.setAttribute('r', 5);
      return c;
    }));
    now.setAttribute('cx', px(x)); now.setAttribute('cy', py(y));
    if (turn) { box.classList.remove('is-turning'); void box.offsetWidth; box.classList.add('is-turning'); }
  }
  ruleBtns.forEach(b => {
    b.addEventListener('click', () => {
      rule = b.dataset.rule; seen.clear();
      ruleBtns.forEach(o => o.setAttribute('aria-checked', String(o === b)));
      machine(true);
    });
  });
  xin.addEventListener('input', () => machine(true));
  // the rules' own labels switch with the language too
  ruleBtns.forEach(b => { b.dataset.en = 'y = ' + RULES[b.dataset.rule].en; });

  /* the two doors */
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

  /* menu */
  const menuBtn = document.querySelector('.menu-btn'), sheet = document.getElementById('sheet');
  const setMenu = open => { sheet.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); document.body.style.overflow = open ? 'hidden' : ''; };
  menuBtn.addEventListener('click', () => setMenu(sheet.hidden));
  sheet.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) { setMenu(false); menuBtn.focus(); } });

  /* start */
  showTheme();
  machine(false);
  if (root.lang === 'en') setLang('en');
  document.querySelector('.lang-btn').addEventListener('click', () => setLang(en() ? 'ar' : 'en'));
})();
