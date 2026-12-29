# Orvyneloa — UI/UX Design System

- Status: Phase 00 baseline
- Last updated: 2026-12-29
- Related: `PRD.md`, `ARCHITECTURE.md`, `SECURITY.md`

## 1. Experience Goals

Orvyneloa should feel like a focused, premium AI workspace:

- Calm and uncluttered.
- Fast to scan and navigate.
- Chat-first, not dashboard-first.
- Responsive from narrow mobile screens to wide desktops.
- Accessible by keyboard and assistive technology.
- Honest about streaming, errors, model selection, pricing, and privacy.

Avoid copying another product’s branding. Use a warm paper light mode, ink text, a graphite-warm dark mode, and no second accent hue. Headings may use a system serif. Do not add a build-time font download.

The rest of this document is unchanged from the previous revision except the token tables below. Routes, layout, components, and accessibility rules stay as specified.

## 4. Design Tokens

### Light Theme

| Token | Value | Usage |
|---|---|---|
| `--background` | `#F4F1EA` | Warm paper app background |
| `--surface` | `#EFECE4` | Panels/cards |
| `--surface-muted` | `#E7E2D8` | Hover/inset areas |
| `--foreground` | `#1A1916` | Primary text |
| `--muted-foreground` | `#5E5A53` | Secondary text |
| `--border` | `#DDD8CE` | Dividers/borders |
| `--accent` | `#1A1916` | Ink, used for primary actions |
| `--accent-foreground` | `#F7F5F0` | Text on accent |
| `--danger` | `#9C3B3B` | Destructive actions |
| `--focus-ring` | `#1A1916` | Keyboard focus |

### Dark Theme

| Token | Value | Usage |
|---|---|---|
| `--background` | `#141311` | App background |
| `--surface` | `#1C1B18` | Panels/cards |
| `--surface-muted` | `#242320` | Hover/inset areas |
| `--foreground` | `#F3F1EA` | Primary text |
| `--muted-foreground` | `#A8A49A` | Secondary text |
| `--border` | `#34322C` | Dividers/borders |
| `--accent` | `#F3F1EA` | Light ink for primary actions |
| `--accent-foreground` | `#141311` | Text on accent |
| `--danger` | `#E08A8A` | Destructive actions |
| `--focus-ring` | `#CFC9BD` | Keyboard focus |

Rules:

- Never use color alone to communicate status.
- Verify body text and control contrast against WCAG AA.
- Preserve visible focus rings in both themes.
- Use reduced motion when `prefers-reduced-motion` is set.
