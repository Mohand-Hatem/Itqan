---
name: الأول في الرياضيات
description: "Arabic RTL mathematics learning platform with deep petrol teal boards, warm paper surfaces, amber highlights, and Alexandria + IBM Plex Sans Arabic typography."
colors:
  primary: "#0D3B46"
  primary-hover: "#00252D"
  board-deep: "#07262E"
  board-border: "#195361"
  accent: "#D97706"
  accent-strong: "#B45309"
  accent-text: "#92400E"
  accent-on-board: "#FDBA74"
  background: "#FAF8F5"
  surface: "#FFFFFF"
  surface-low: "#F5F3F0"
  surface-high: "#EAE8E5"
  border: "#C1C8CA"
  control-border: "#71787B"
  text: "#1B1C1A"
  text-muted: "#41484A"
  on-primary: "#FFFFFF"
  success: "#1B7F4B"
  warning-text: "#92400E"
  warning-bg: "#FFF4D6"
  error: "#BA1A1A"
  error-bg: "#FFDAD6"
typography:
  display:
    fontFamily: Alexandria
    fontSize: 40px
    fontWeight: 700
    lineHeight: 54px
  display-mobile:
    fontFamily: Alexandria
    fontSize: 30px
    fontWeight: 700
    lineHeight: 40px
  h1:
    fontFamily: Alexandria
    fontSize: 32px
    fontWeight: 600
    lineHeight: 44px
  h2:
    fontFamily: Alexandria
    fontSize: 24px
    fontWeight: 600
    lineHeight: 34px
  h3:
    fontFamily: Alexandria
    fontSize: 20px
    fontWeight: 600
    lineHeight: 30px
  body:
    fontFamily: IBM Plex Sans Arabic
    fontSize: 16px
    fontWeight: 400
    lineHeight: 28px
  small:
    fontFamily: IBM Plex Sans Arabic
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
  label:
    fontFamily: IBM Plex Sans Arabic
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
  caption:
    fontFamily: IBM Plex Sans Arabic
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
  code:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: 500
    lineHeight: 22px
rounded:
  sm: 4px
  md: 8px
  lg: 12px
  xl: 16px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
---

# الأول في الرياضيات

## Look
Deep petrol teal boards, warm paper background, amber highlights, thin borders, faint Cartesian grid. This matches the approved landing screen.

## Color rules
- Primary teal: main buttons, headings emphasis, active navigation, sidebar and footer.
- Accent amber `#D97706`: curves, points, icons, underlines and large shapes. Its button text is dark (`text`), never white.
- Small amber text on light backgrounds uses `accent-text`. On teal use `accent-on-board`.
- Status is always color plus icon plus label.

## Type
Alexandria for headings, IBM Plex Sans Arabic for body, JetBrains Mono for codes and emails. Arabic has no letter-spacing. Digits 0-9. Formulas are rendered math, left-to-right, never raw LaTeX source.

## Layout
Arabic RTL. Desktop 1440px, 1200px content, 12 columns. Sidebar on the right. Cards: white, 1px border, 12px radius, small shadow; lift on hover only for clickable cards.

## Logo
Rounded teal square with a numeral 1 drawn as a rising curve and an amber point at its top. Use the supplied files or SVG unchanged.

## Illustration
Original flat SVG math drawings (surfaces, vector fields, normal curve, slope field, matrices, compass construction) in teal and amber with 1.8px strokes. No stock photos, no AI portraits.

## Never
Invented statistics, ratings, testimonials, accreditations or university names. Online payment. Public sign-up without invitation or code.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
