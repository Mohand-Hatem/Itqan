// الأول في الرياضيات · Tailwind tokens for the public pages (home, about, how it works, login), PLAN.md Round 2.
// Copied from the new Stitch source (stitch_al_awwal_math_platform_design_system (3)/stitch_al_awwal_math_platform_design_system/a1/code.html).
// Owner change 2026-11-29: text roles use Noto Sans Arabic (was IBM Plex Sans Arabic) and the small roles are 1px larger
// (label 14, small 15, caption 13), chosen on explore-type-math.html.
// The student pages keep shared/tw-config.js: several key names clash (surface, error, rounded-*), so the two are kept apart.
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#0D3B46',
        'primary-hover': '#00252D',
        'board-deep': '#07262E',
        'board-border': '#195361',
        'accent': '#D97706',
        'accent-strong': '#B45309',
        'accent-text': '#92400E',
        'accent-on-board': '#FDBA74',
        'background': '#FAF8F5',
        'surface': '#FFFFFF',
        'surface-low': '#F5F3F0',
        'surface-high': '#EAE8E5',
        'border': '#C1C8CA',
        'control-border': '#71787B',
        'text': '#1B1C1A',
        'text-muted': '#41484A',
        'on-primary': '#FFFFFF',
        'success': '#1B7F4B',
        'warning-text': '#92400E',
        'warning-bg': '#FFF4D6',
        'error': '#BA1A1A',
        'error-bg': '#FFDAD6',
      },
      borderRadius: {
        'sm': '4px',
        'md': '8px',
        'lg': '12px',
        'xl': '16px',
        'full': '9999px',
      },
      spacing: {
        'xs': '4px',
        'sm': '8px',
        'md': '16px',
        'lg': '24px',
        'xl': '40px',
      },
      fontFamily: {
        'display': ['"Alexandria"', 'sans-serif'],
        'h1': ['"Alexandria"', 'sans-serif'],
        'h2': ['"Alexandria"', 'sans-serif'],
        'h3': ['"Alexandria"', 'sans-serif'],
        'body': ['"Noto Sans Arabic"', 'sans-serif'],
        'small': ['"Noto Sans Arabic"', 'sans-serif'],
        'label': ['"Noto Sans Arabic"', 'sans-serif'],
        'caption': ['"Noto Sans Arabic"', 'sans-serif'],
        'code': ['"JetBrains Mono"', 'monospace'],
      },
      fontSize: {
        'display': ['40px', { lineHeight: '54px', fontWeight: '700' }],
        'display-mobile': ['30px', { lineHeight: '40px', fontWeight: '700' }],
        'h1': ['32px', { lineHeight: '44px', fontWeight: '600' }],
        'h2': ['24px', { lineHeight: '34px', fontWeight: '600' }],
        'h3': ['20px', { lineHeight: '30px', fontWeight: '600' }],
        'body': ['16px', { lineHeight: '28px', fontWeight: '400' }],
        'small': ['15px', { lineHeight: '25px', fontWeight: '400' }],
        'label': ['14px', { lineHeight: '20px', fontWeight: '500' }],
        'caption': ['13px', { lineHeight: '20px', fontWeight: '400' }],
        'code': ['14px', { lineHeight: '22px', fontWeight: '500' }],
      },
      transitionDuration: {
        'state-change': '150ms',
        'surface-enter': '240ms',
        'surface-exit': '150ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
