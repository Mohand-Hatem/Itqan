// الأول في الرياضيات · shared behaviour for every page: the phone menu, the current page in the nav, the FAQ accordion.
// A plain script (no modules), so pages also work when opened straight from disk.
(function () {
  // phone and tablet menu
  const menuBtn = document.querySelector('[data-menu-btn]');
  const sheet = document.querySelector('[data-menu-sheet]');
  if (menuBtn && sheet) {
    const icon = menuBtn.querySelector('.material-symbols-outlined');
    const set = open => {
      sheet.hidden = !open;
      menuBtn.setAttribute('aria-expanded', String(open));
      if (icon) icon.textContent = open ? 'close' : 'menu';
      document.body.style.overflow = open ? 'hidden' : '';
    };
    menuBtn.addEventListener('click', () => set(sheet.hidden));
    sheet.querySelectorAll('a').forEach(a => a.addEventListener('click', () => set(false)));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) { set(false); menuBtn.focus(); } });
    matchMedia('(min-width: 1024px)').addEventListener('change', e => { if (e.matches) set(false); });
  }

  // the current page gets Stitch's active style in the nav
  const page = document.body.dataset.page;
  document.querySelectorAll('[data-nav]').forEach(a => {
    if (a.dataset.nav !== page) return;
    a.setAttribute('aria-current', 'page');
    a.classList.add('text-primary', 'bg-surface-container-high', 'font-semibold');
    a.classList.remove('text-on-surface-variant');
  });

  // public pages (Round 2): the current page only gets aria-current; the header styles it with aria-[current=page]:
  document.querySelectorAll('[data-pnav="' + page + '"]').forEach(a => a.setAttribute('aria-current', 'page'));

  // FAQ: one answer open at a time
  document.querySelectorAll('[data-faq]').forEach(list => {
    list.querySelectorAll('.faq-card').forEach(card => {
      const btn = card.querySelector('button');
      btn.addEventListener('click', () => {
        const open = !card.classList.contains('is-open');
        list.querySelectorAll('.faq-card.is-open').forEach(c => { c.classList.remove('is-open'); c.querySelector('button').setAttribute('aria-expanded', 'false'); });
        card.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
      });
    });
  });
})();
