// Concept 01: language, theme, stage picker, the two forms and the curve tracer.
// A classic script (not a module) so it also runs when index.html is opened straight from disk (file://).
// The page reads whole without it.
(function () {
  const root = document.documentElement;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };
  const toAr = s => String(s).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]).replace(/\./g, '٫');

  // language: Arabic first, English on demand; each element keeps its Arabic in data-ar
  function setLang(lang) {
    const en = lang === 'en';
    root.lang = en ? 'en' : 'ar';
    root.dir = en ? 'ltr' : 'rtl';
    document.querySelectorAll('[data-en]').forEach(el => {
      if (el.dataset.ar === undefined) el.dataset.ar = el.textContent;
      el.textContent = en ? el.dataset.en : el.dataset.ar;
    });
    ['aria-label', 'alt', 'content'].forEach(attr => {
      document.querySelectorAll(`[data-en-${attr}]`).forEach(el => {
        const keep = 'ar' + attr.replace(/-./g, m => m[1].toUpperCase()).replace(/^./, c => c.toUpperCase());
        if (el.dataset[keep] === undefined) el.dataset[keep] = el.getAttribute(attr) || '';
        el.setAttribute(attr, en ? el.getAttribute(`data-en-${attr}`) : el.dataset[keep]);
      });
    });
    const btn = document.querySelector('.lang-btn');
    if (btn) { btn.textContent = en ? 'ع' : 'EN'; btn.setAttribute('aria-label', en ? 'العربية' : 'English'); }
    store.set('awal-lang', lang);
  }
  if (store.get('awal-lang') === 'en') setLang('en');
  document.querySelector('.lang-btn')?.addEventListener('click', () => setLang(root.lang === 'en' ? 'ar' : 'en'));
  // the hero entrance (motion.js) puts the headline's original words back when it ends: apply the language again after it
  setTimeout(() => { if (root.lang === 'en') setLang('en'); }, 1700);

  // theme: light or dark, chosen in the head before paint; this button flips and remembers it
  const themeBtn = document.querySelector('.theme-btn');
  const meta = document.querySelector('meta[name="theme-color"]');
  function showTheme() {
    const dark = root.dataset.theme === 'dark';
    themeBtn?.setAttribute('aria-pressed', String(dark));
    if (meta) meta.content = dark ? '#111827' : '#fbfaf4';
  }
  showTheme();
  themeBtn?.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    store.set('awal-theme', root.dataset.theme);
    showTheme();
  });

  // stage picker: points on a number line acting as tabs (arrow keys follow the reading direction)
  const tabs = [...document.querySelectorAll('.stage-pt')];
  function pick(tab, focus) {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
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
  if (tabs.length) pick(tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0]);

  // the two doors: check the fields here, show the error under its field, then the success state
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

  // the curve tracer: point at the plane and a dot rides y = 3√x, reading out x and y
  const plane = document.querySelector('.plane');
  const svg = plane && plane.querySelector('svg');
  if (svg) {
    const guide = svg.querySelector('.tracer-guide');
    const dot = svg.querySelector('.tracer-dot');
    const tag = svg.querySelector('.tracer-tag');
    const label = tag.querySelector('text');
    svg.addEventListener('pointermove', e => {
      const pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      const ux = Math.min(9, Math.max(0, (p.x - 50) / 60));
      const uy = 3 * Math.sqrt(ux);
      const px = 50 + ux * 60, py = 500 - uy * 50;
      guide.setAttribute('d', `M${px} 500V${py}H50`);
      dot.setAttribute('cx', px); dot.setAttribute('cy', py);
      const tx = px > 500 ? px - 164 : px + 14;
      tag.setAttribute('transform', `translate(${tx} ${Math.max(-30, py - 46)})`);
      const x = ux.toFixed(1), y = uy.toFixed(1);
      label.textContent = root.lang === 'en' ? `x = ${x} · y = ${y}` : `س = ${toAr(x)} · ص = ${toAr(y)}`;
      plane.classList.add('is-tracing');
    });
    svg.addEventListener('pointerleave', () => plane.classList.remove('is-tracing'));
  }

  // opened from disk, the kit's modules cannot load: give the phone menu its own toggle
  if (location.protocol === 'file:') {
    const nav = document.querySelector('header.nav');
    const toggle = nav && nav.querySelector('.nav__toggle');
    if (toggle) {
      const close = () => { nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); document.body.classList.remove('nav-locked'); };
      toggle.addEventListener('click', () => {
        const open = !nav.classList.contains('is-open');
        nav.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', String(open));
        document.body.classList.toggle('nav-locked', open);
      });
      nav.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', close));
    }
  }
})();
