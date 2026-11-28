// Concept 03: language, theme, the bar over the photograph, the stage tabs, the hero's stage picker, the forms and the menu.
// A plain script, so it runs when index.html is opened straight from disk. The page reads whole without it.
(function () {
  const root = document.documentElement;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };
  const en = () => root.lang === 'en';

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
    store.set('awal3-lang', lang);
  }

  /* theme */
  const themeBtn = document.querySelector('.theme-btn');
  const meta = document.querySelector('meta[name="theme-color"]');
  const showTheme = () => {
    const dark = root.dataset.theme === 'dark';
    themeBtn.setAttribute('aria-pressed', String(dark));
    if (meta) meta.content = dark ? '#061d17' : '#003629';
  };
  themeBtn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    store.set('awal3-theme', root.dataset.theme);
    showTheme();
  });

  /* the bar: clear over the photograph, solid once the hero is behind it */
  const bar = document.querySelector('.bar');
  const hero = document.querySelector('.hero');
  const solid = () => bar.classList.toggle('is-solid', window.scrollY > hero.offsetHeight - 120);
  addEventListener('scroll', solid, { passive: true });
  solid();

  /* stage tabs (arrow keys follow the reading direction) */
  const tabs = [...document.querySelectorAll('.seg__b')];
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
  pick(tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0]);

  /* the hero's stage picker opens WhatsApp with the stage already written */
  const join = document.getElementById('hero-join');
  join.addEventListener('submit', e => {
    e.preventDefault();
    const sel = join.querySelector('select');
    if (!sel.value) {
      join.classList.remove('is-wrong'); void join.offsetWidth; join.classList.add('is-wrong');
      sel.focus();
      return;
    }
    // shortcut: no number in the link until the teacher gives one (decision 7)
    window.open('https://wa.me/?text=' + encodeURIComponent('أريد الاشتراك في ' + sel.value), '_blank', 'noopener');
  });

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

  /* the menu on tablets and phones */
  const menuBtn = document.querySelector('.menu-btn'), sheet = document.getElementById('sheet');
  const setMenu = open => { sheet.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); document.body.style.overflow = open ? 'hidden' : ''; bar.classList.toggle('is-solid', open || window.scrollY > hero.offsetHeight - 120); };
  menuBtn.addEventListener('click', () => setMenu(sheet.hidden));
  sheet.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) { setMenu(false); menuBtn.focus(); } });

  /* start */
  showTheme();
  if (root.lang === 'en') setLang('en');
  document.querySelector('.lang-btn').addEventListener('click', () => setLang(en() ? 'ar' : 'en'));
})();
