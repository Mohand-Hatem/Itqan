// الأول في الرياضيات · shared Tailwind tokens for every page (PLAN.md decision S1, S3).
// Values copied from the chosen Stitch page (stitch_itqan_platform_design_system (3)/code.html):
// petrol teal primary, amber secondary, warm cream surface. Load this right after the Tailwind CDN script.
tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: '#0D3B46', 'primary-container': '#0D3B46', 'on-primary': '#ffffff', 'on-primary-container': '#ffffff',
        'primary-fixed': '#bfe9f7', 'primary-fixed-dim': '#a4cddb', 'on-primary-fixed': '#001f27', 'on-primary-fixed-variant': '#224c58',
        'inverse-primary': '#a4cddb', 'surface-tint': '#3c6470',
        secondary: '#D97706', 'on-secondary': '#ffffff', 'secondary-container': '#fe932c', 'on-secondary-container': '#663500',
        'secondary-fixed': '#ffdcc3', 'secondary-fixed-dim': '#ffb77d', 'on-secondary-fixed': '#2f1500', 'on-secondary-fixed-variant': '#6e3900',
        tertiary: '#351a01', 'on-tertiary': '#ffffff', 'tertiary-container': '#4e2f11', 'on-tertiary-container': '#c39670',
        'tertiary-fixed': '#ffdcc1', 'tertiary-fixed-dim': '#eebd94', 'on-tertiary-fixed': '#2e1500', 'on-tertiary-fixed-variant': '#613f20',
        error: '#ba1a1a', 'on-error': '#ffffff', 'error-container': '#ffdad6', 'on-error-container': '#93000a',
        background: '#FAF8F5', 'on-background': '#1b1c1a',
        surface: '#FAF8F5', 'surface-bright': '#fbf9f6', 'surface-dim': '#dbdad7', 'surface-variant': '#e4e2df',
        'surface-container-lowest': '#ffffff', 'surface-container-low': '#f5f3f0', 'surface-container': '#efeeeb',
        'surface-container-high': '#eae8e5', 'surface-container-highest': '#e4e2df',
        'on-surface': '#1b1c1a', 'on-surface-variant': '#41484a', 'inverse-surface': '#30312f', 'inverse-on-surface': '#f2f0ed',
        outline: '#71787b', 'outline-variant': '#c1c8ca',
        // the dark "chalkboard" panels inside primary areas
        board: '#07262e', 'board-line': '#195361',
      },
      borderRadius: { DEFAULT: '0.25rem', lg: '0.5rem', xl: '0.75rem', '2xl': '1rem', full: '9999px' },
      spacing: {
        'space-xs': '0.25rem', 'space-sm': '0.5rem', 'space-md': '1rem', 'space-lg': '1.5rem', 'space-xl': '2.5rem',
        gutter: '1.5rem', 'gutter-lg': '2rem', margin: '2rem', 'margin-md': '2.5rem', 'margin-lg': '3.5rem',
      },
      fontFamily: {
        'display-lg': ['Alexandria', 'sans-serif'], 'display-lg-mobile': ['Alexandria', 'sans-serif'],
        'headline-lg': ['Alexandria', 'sans-serif'], 'headline-lg-mobile': ['Alexandria', 'sans-serif'],
        'headline-md': ['Alexandria', 'sans-serif'], 'headline-sm': ['Alexandria', 'sans-serif'],
        'title-lg': ['IBM Plex Sans Arabic', 'sans-serif'], 'title-md': ['IBM Plex Sans Arabic', 'sans-serif'],
        'body-lg': ['IBM Plex Sans Arabic', 'sans-serif'], 'body-md': ['IBM Plex Sans Arabic', 'sans-serif'], 'body-sm': ['IBM Plex Sans Arabic', 'sans-serif'],
        'label-lg': ['IBM Plex Sans Arabic', 'sans-serif'], 'label-md': ['IBM Plex Sans Arabic', 'sans-serif'], 'label-sm': ['IBM Plex Sans Arabic', 'sans-serif'],
        'code-md': ['JetBrains Mono', 'IBM Plex Sans Arabic', 'monospace'],
        mono: ['JetBrains Mono', 'IBM Plex Sans Arabic', 'monospace'],
      },
      fontSize: {
        'display-lg': ['40px', { lineHeight: '58px', letterSpacing: '0', fontWeight: '700' }],
        'display-lg-mobile': ['30px', { lineHeight: '44px', letterSpacing: '0', fontWeight: '700' }],
        'headline-lg': ['32px', { lineHeight: '46px', letterSpacing: '0', fontWeight: '600' }],
        'headline-lg-mobile': ['24px', { lineHeight: '36px', fontWeight: '600' }],
        'headline-md': ['24px', { lineHeight: '36px', fontWeight: '600' }],
        'headline-sm': ['20px', { lineHeight: '30px', fontWeight: '600' }],
        'title-lg': ['18px', { lineHeight: '28px', fontWeight: '600' }],
        'title-md': ['16px', { lineHeight: '24px', fontWeight: '600' }],
        'body-lg': ['18px', { lineHeight: '32px', fontWeight: '400' }],
        'body-md': ['16px', { lineHeight: '28px', fontWeight: '400' }],
        'body-sm': ['14px', { lineHeight: '24px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', fontWeight: '500' }],
        'label-md': ['13px', { lineHeight: '18px', fontWeight: '600' }],
        'label-sm': ['12px', { lineHeight: '18px', fontWeight: '500' }],
        'code-md': ['13px', { lineHeight: '20px', fontWeight: '500' }],
      },
    },
  },
};
