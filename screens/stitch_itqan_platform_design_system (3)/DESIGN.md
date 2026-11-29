---
name: Itqan Math System
colors:
  surface: '#f7faf6'
  surface-dim: '#d8dbd7'
  surface-bright: '#f7faf6'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f1f4f0'
  surface-container: '#ecefeb'
  surface-container-high: '#e6e9e5'
  surface-container-highest: '#e0e3df'
  on-surface: '#181c1a'
  on-surface-variant: '#414845'
  inverse-surface: '#2d312f'
  inverse-on-surface: '#eef2ee'
  outline: '#717974'
  outline-variant: '#c0c8c3'
  surface-tint: '#3c6657'
  primary: '#00241a'
  on-primary: '#ffffff'
  primary-container: '#0e3b2e'
  on-primary-container: '#7aa694'
  inverse-primary: '#a3d0be'
  secondary: '#136b4e'
  on-secondary: '#ffffff'
  secondary-container: '#a2f3ce'
  on-secondary-container: '#1c7154'
  tertiary: '#1b2200'
  on-tertiary: '#ffffff'
  tertiary-container: '#2e3800'
  on-tertiary-container: '#8da709'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#bfecd9'
  primary-fixed-dim: '#a3d0be'
  on-primary-fixed: '#002117'
  on-primary-fixed-variant: '#244e40'
  secondary-fixed: '#a2f3ce'
  secondary-fixed-dim: '#87d6b3'
  on-secondary-fixed: '#002115'
  on-secondary-fixed-variant: '#005139'
  tertiary-fixed: '#d2ef58'
  tertiary-fixed-dim: '#b6d33e'
  on-tertiary-fixed: '#181e00'
  on-tertiary-fixed-variant: '#3f4c00'
  background: '#f7faf6'
  on-background: '#181c1a'
  surface-variant: '#e0e3df'
typography:
  display-lg:
    fontFamily: Alexandria
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 60px
    letterSpacing: -0.02em
  display-mobile:
    fontFamily: Alexandria
    fontSize: 32px
    fontWeight: '800'
    lineHeight: 42px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Alexandria
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 44px
  headline-lg-mobile:
    fontFamily: Alexandria
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 34px
  headline-md:
    fontFamily: Alexandria
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 34px
  headline-sm:
    fontFamily: Alexandria
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 30px
  title-md:
    fontFamily: IBM Plex Sans Arabic
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
  body-lg:
    fontFamily: IBM Plex Sans Arabic
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 26px
  body-md:
    fontFamily: IBM Plex Sans Arabic
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 22px
  body-sm:
    fontFamily: IBM Plex Sans Arabic
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
  label-lg:
    fontFamily: IBM Plex Sans Arabic
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  label-md:
    fontFamily: IBM Plex Sans Arabic
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
  code-formula:
    fontFamily: JetBrains Mono
    fontSize: 15px
    fontWeight: '500'
    lineHeight: 24px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-sm: 1rem
  margin: 2rem
  margin-sm: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

This design system establishes an academic yet contemporary digital ecosystem tailored specifically for university-level mathematics in an RTL (Right-to-Left) Arabic context. Inspired by classic chalkboard precision, engineering grid graph paper, and modern computational aesthetics, the visual language balances intellectual rigor with vibrant clarity.

The visual style blends **Modern Editorial Minimalism** with **Tactile Academic Structure**:
- **Chalkboard & Grid Metaphor:** Deep slate forest green mirrors lecture hall blackboards, while light graph-paper grid backings provide mathematical grounding and structure.
- **Dynamic Analytic Accents:** High-visibility electric lime, hyperbolic curve coral, and functional spectrum violet punctuate formulas, active vector states, theorems, and graph interactions.
- **RTL Fluidity & Clarity:** Natural typographic cadence designed for bidirectional equation solving, complex proofs, and interactive matrix or coordinate displays without cognitive friction.

## Colors

The color palette directly references the university mathematics environment:

- **Deep Blackboard Slate (`#0E3B2E` - Primary):** The anchoring color for institutional authority, navigation headers, primary emphasis containers, and key structural surfaces.
- **Pine Mathematical Green (`#146C4F` - Secondary):** Used for primary buttons, active interactive nodes, step indicators in mathematical derivations, and highlighted formula containers.
- **Electric Accent Lime (`#D4F25A` - Tertiary / Highlight):** High-contrast neon pop used for key solution checkpoints, badge alerts, graph tangent limits, and active navigational focus points against dark containers.
- **Vector Coral (`#E8603C` - Curve & Error Accent):** Dedicated to plotting functional curves, dynamic coordinate nodes, warning states, and critical points (minima/maxima).
- **Matrix Violet (`#5B3FA6` - Theoretical Accent):** Applied to secondary functions, complex plane parameters, integrals, and advanced proofs.
- **Graph Paper Neutral (`#F5F8F4` - Canvas Base):** A soft, eye-resting off-white base with an optional 16px/32px subtle grid overlay (`rgba(20, 108, 79, 0.05)`) mimicking engineering paper for extended calculation sessions.

## Typography

The typographical pairing provides clear, readable academic communication:
- **Headings (Alexandria):** A contemporary geometric Arabic display typeface with crisp counters and robust terminals, echoing structural mathematical forms and modern university signage.
- **Body & Data (IBM Plex Sans Arabic):** Highly legible, humanistic, and engineered specifically for high-density academic texts, analytical step-by-step logic, and complex bidirectional text layouts.
- **Formulas & Code (JetBrains Mono):** Reserved for inline LaTeX, matrix notations, Cartesian coordinates, and symbolic scripts to maintain vertical alignment and clear numeric character distinction.

## Layout & Spacing

The layout is built upon an 8pt modular coordinate system:
- **Desktop (12 Columns):** 1200px max-width container with 24px gutters and 32px margins, accommodating dual-panel split views (step-by-step derivation on right, interactive dynamic graph on left).
- **Tablet (8 Columns):** Fluid layout with 16px gutters and 24px margins. Panels collapse into stacked responsive tab containers.
- **Mobile (4 Columns):** Single column stream with 16px gutters and 16px lateral padding. Sticky bottom interaction bars allow continuous formula navigation and calculator expansion.
- **Directionality (RTL):** All margin vectors, chevron indicators, column progressions, and formula steps flow naturally from right to left, while embedded numeric equations adhere to standard mathematical inline left-to-right syntax.

## Elevation & Depth

Visual hierarchy reflects the structured precision of mathematical planes:

- **Level 0 (Canvas):** `#F5F8F4` featuring an optional discrete 1px CSS linear pattern simulating 24px isometric or Cartesian grid lines in `#E2EAE0`.
- **Level 1 (Card & Module Surface):** Solid pure white (`#FFFFFF`) with a 1px border of `#E1E9DF`. Clean, flat surfaces with no heavy drop shadows to prevent visual noise during intensive reading.
- **Level 2 (Interactive Floating Controls & Palettes):** Subtle ambient elevation: `box-shadow: 0 4px 20px -2px rgba(14, 59, 46, 0.08)`.
- **Level 3 (Dark Slate Mathematical Canvas / Chalkboard Mode):** Full `#0E3B2E` containers with inner borders (`1px solid rgba(212, 242, 90, 0.15)`), where highlights switch to `#D4F25A` and `#E8603C` for radiant focus and graphing contrast.

## Shapes

The design system incorporates geometric curves inspired by the brand’s parabolic mark:
- **Base Components (Inputs, Buttons, Cards):** Standard radius of `8px` (`0.5rem`) balances algorithmic geometry with soft digital tactile feel.
- **Graph & Solution Surfaces:** `16px` (`1rem`) to frame coordinate planes and dynamic exercise containers gently.
- **Interactive Badges & Tool Pills:** Pill-shaped (`9999px`) for formula variables, category tags, and step-indicator chips.

## Components

- **Buttons:**
  - *Primary Button:* Solid `#146C4F` background with `#FFFFFF` label text, transitioning to `#0E3B2E` on hover. Contains rounded-md padding (`10px 20px`).
  - *Accent Action Button:* `#D4F25A` fill with `#0E3B2E` bold typography, reserved for "Solve", "Verify Proof", and final submissions.
  - *Ghost / Outline Button:* 1.5px border of `#146C4F`, transparent background, pine green text.

- **Formula & Math Inputs:**
  - White surface with a 1px `#D2DCD0` border, focusing to a 2px `#146C4F` halo. Built-in Arabic-to-LaTeX live preview toolbar with responsive virtual keyboard toggles (Greek symbols, calculus operators, matrices).

- **Cards & Derivation Blocks:**
  - Structured cards featuring a light green-tinted header band for theorem titles (`#EBF3EE`), paired with clean body segments for proof sequences.
  - Active steps highlighted by an RTL right-hand vertical bar in `#146C4F` or `#D4F25A`.

- **Coordinate & Graph Viewports:**
  - Embedded chalkboard container (`#0E3B2E`) with coordinate axes in `#5B3FA6` and plotted curves in high-luminosity `#E8603C` and `#D4F25A`.
  - Node controllers feature smooth white-filled circular handles with coral focal dots reflecting the brand mark geometry.

- **Chips & Status Badges:**
  - *Calculus / Topic Tags:* Tinted background (`rgba(20, 108, 79, 0.1)`) with `#146C4F` text.
  - *Difficulty Indicators:* Level 1 (Lime `#D4F25A`), Level 2 (Coral `#E8603C`), Level 3 (Violet `#5B3FA6`).