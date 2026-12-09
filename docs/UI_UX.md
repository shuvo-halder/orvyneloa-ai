# ModelNest — UI/UX Design System

- Status: Phase 00 baseline
- Last updated: 2026-12-09
- Related: `PRD.md`, `ARCHITECTURE.md`, `SECURITY.md`

## 1. Experience Goals

ModelNest should feel like a focused, premium AI workspace:

- Calm and uncluttered.
- Fast to scan and navigate.
- Chat-first, not dashboard-first.
- Responsive from narrow mobile screens to wide desktops.
- Accessible by keyboard and assistive technology.
- Honest about streaming, errors, model selection, pricing, and privacy.

Avoid copying another product’s branding. Use a restrained neutral palette, graphite dark mode, off-white light mode, and indigo accent.

## 2. Routes and Page Structure

| Route | Purpose |
|---|---|
| `/login` | Private owner login |
| `/` | Redirect to new chat or most recent active conversation |
| `/c/[conversationId]` | Chat workspace |
| `/settings/general` | Theme, defaults, system prompt, context/output limits |
| `/settings/providers` | Provider status, verification, consent |
| `/settings/models` | Model availability, capabilities, pricing verification state |
| `/settings/usage` | Usage evidence and error categories |
| `/settings/data` | Export and deletion controls |

All routes except `/login` and the minimal health endpoint are protected.

## 3. Layout

### Desktop

- Full-height application shell.
- Left sidebar width: approximately `17rem` (272px); collapsible to icon rail or hidden.
- Main workspace: flexible width with readable message column, max width about `48rem` (768px).
- Header: conversation title, model selector, actions, theme access.
- Composer anchored at bottom with safe-area padding.
- Settings pages use the same shell or a focused settings layout with a back link.

### Mobile

- Sidebar becomes a modal/drawer with focus trap and escape/close support.
- Header remains compact.
- Composer uses full width and respects virtual keyboard/safe-area insets.
- No horizontal scrolling for normal content.
- Code blocks scroll horizontally within their own container.

## 4. Design Tokens

Initial tokens (final values verified for contrast in Phase 03):

### Light Theme

| Token | Value | Usage |
|---|---|---|
| `--background` | `#F7F7F4` | Off-white app background |
| `--surface` | `#FFFFFF` | Panels/cards |
| `--surface-muted` | `#F0F0EC` | Hover/inset areas |
| `--foreground` | `#18181B` | Primary text |
| `--muted-foreground` | `#52525B` | Secondary text |
| `--border` | `#DEDED8` | Dividers/borders |
| `--accent` | `#4F46E5` | Primary accent |
| `--accent-foreground` | `#FFFFFF` | Text on accent |
| `--danger` | `#B91C1C` | Destructive actions |
| `--focus-ring` | `#4338CA` | Keyboard focus |

### Dark Theme (Graphite)

| Token | Value | Usage |
|---|---|---|
| `--background` | `#0B0D10` | App background |
| `--surface` | `#12151A` | Panels/cards |
| `--surface-muted` | `#1A1E24` | Hover/inset areas |
| `--foreground` | `#F4F4F5` | Primary text |
| `--muted-foreground` | `#A1A1AA` | Secondary text |
| `--border` | `#292E36` | Dividers/borders |
| `--accent` | `#818CF8` | Accent adjusted for dark contrast |
| `--accent-foreground` | `#111318` | Text on accent |
| `--danger` | `#F87171` | Destructive actions |
| `--focus-ring` | `#A5B4FC` | Keyboard focus |

Rules:

- Never use color alone to communicate status.
- Verify body text and control contrast against WCAG AA.
- Preserve visible focus rings in both themes.
- Use reduced motion when `prefers-reduced-motion` is set.

## 5. Typography

- UI sans-serif stack, self-hosted or system-safe; no build-time network dependency.
- Code: monospace stack with ligatures disabled by default.
- Sizes:
  - Body: 15–16px, line-height 1.55–1.7.
  - Conversation title: 14–15px, medium weight.
  - Page heading: 24–30px.
  - Metadata: 12–13px.
- Avoid all-caps for long labels.
- Bengali and mixed-script content must remain readable; test line-height and wrapping.

## 6. Spacing and Shape

- Base spacing scale: 4px.
- Common gaps: 8, 12, 16, 24, 32px.
- Border radius: 8px controls, 12px panels, 16px composer where appropriate.
- Shadows: subtle, low-contrast; avoid heavy elevation.
- Borders provide structure more than shadows.
- Animations: 120–180ms, restrained; respect reduced motion.

## 7. Core Components

### Sidebar

- Product mark/name.
- New Chat button.
- Search input.
- Conversation groups:
  - Pinned.
  - Today.
  - Yesterday.
  - Previous 7 days.
  - Previous 30 days.
  - Older.
  - Archived (separate toggle/filter).
- Conversation row actions: rename, pin/unpin, archive/unarchive, delete.
- Overflow menu with keyboard support.
- Mobile drawer with focus trap.
- Empty state when no conversations exist.

### Header

- Conversation title with rename affordance.
- Model selector showing provider and model.
- Eligibility/verification indicator when relevant.
- Actions: export, conversation menu, settings, theme.
- Streaming stop control when active.

### Message List

- User messages right-aligned or visually distinct; assistant messages left-aligned.
- Provider/model attribution near assistant responses.
- Streaming cursor/status.
- Copy response action.
- Regenerate action.
- Edit action on user messages.
- Branch navigation when multiple descendants exist.
- Error and interrupted banners with safe retry controls.
- Scroll-to-bottom control when the user has scrolled away.
- Streaming autoscroll only when the user is near the bottom.

### Composer

- Multiline textarea with auto-resize within limits.
- Send button; stop button replaces it while streaming.
- Enter sends; Shift+Enter inserts newline.
- Disabled with clear reason when no eligible model or while a conflicting stream is active.
- Character/context limit guidance without exposing implementation internals.
- Accessible label and keyboard focus.

### Model Selector

- Groups by provider.
- Shows capabilities and context window.
- Disables ineligible models with a reason.
- Clearly marks free/verified/stale/unknown pricing states.
- Shows provider consent requirement.
- Auto mode option explains that selection is policy-constrained.
- Never implies a paid model is free.

### Markdown and Code

- React Markdown with raw HTML disabled.
- Shiki highlighting with lazy loading where practical.
- Copy-code button per block.
- Inline code styling distinct from body.
- Tables, lists, links, and blockquotes remain readable on mobile.
- External links use safe `rel` attributes.
- Remote images from model output are not rendered by default to avoid tracking and unsafe content.

### Dialogs

- Rename, delete, archive, provider consent, disable free-only, and data deletion use accessible dialogs.
- Destructive confirmation requires explicit action; high-risk data deletion requires typed confirmation.
- Focus is trapped and restored correctly.
- Escape closes unless the operation is in progress.

## 8. States

Every asynchronous surface provides:

- Empty state.
- Loading/skeleton state.
- Streaming state.
- Success state.
- Error state with safe message and retry where appropriate.
- Interrupted/cancelled state.
- Disabled state with reason.

Specific examples:

| Surface | Empty | Loading | Error |
|---|---|---|---|
| Conversation list | “No conversations yet” | Skeleton rows | Retry + safe message |
| Chat | Suggested starting prompt | Initial skeleton/pending | Message with retry/regenerate |
| Model selector | “No eligible models” | Loading models | Verification/config guidance |
| Usage | “No usage recorded” | Skeleton summary | Retry |
| Providers | “No providers configured” | Skeleton | Safe configuration error |

Mock/development data must be labeled as mock. Never present mock usage or provider data as real.

## 9. Keyboard Interactions

Proposed shortcuts:

| Shortcut | Action |
|---|---|
| `Ctrl/Cmd + K` | Focus conversation search |
| `Ctrl/Cmd + Shift + O` | New chat |
| `Enter` | Send message |
| `Shift + Enter` | Newline |
| `Escape` | Close dialog/drawer; may stop streaming only when focus is in the stop context |
| `Ctrl/Cmd + Shift + S` | Open settings (optional if conflict-free) |
| `Tab` / `Shift + Tab` | Move focus |
| `Arrow` keys | Navigate menus/lists where appropriate |

Shortcuts must not fire while typing in an input unless explicitly intended.

## 10. Accessibility Requirements

- Semantic landmarks and headings.
- Accessible names for icon buttons.
- Visible focus indicators.
- Keyboard access to all actions.
- Focus management for drawers/dialogs.
- Live regions for stream completion/errors without announcing every token.
- Sufficient contrast in both themes.
- Respect reduced motion.
- Do not use color alone for status.
- Screen-reader labels for model eligibility and message status.
- Touch targets approximately 44px minimum on mobile.
- No autofocus that traps or disorients.

## 11. Responsive Behavior

- Mobile: 320px minimum supported width.
- Sidebar hidden by default on small screens.
- Model selector may become a sheet/dialog.
- Message actions wrap without crowding content.
- Code blocks and tables scroll internally.
- Composer remains reachable with on-screen keyboard.
- Test at representative widths: 360, 390, 768, 1024, 1440px.

## 12. Privacy and Trust UI

- Login page states that this is a private single-user workspace.
- Provider settings explain that context is sent to the selected provider.
- Model selector displays provider identity, not just a model name.
- Free-only status is visible in settings and when selecting models.
- If free-only is disabled, display a persistent warning.
- Usage page distinguishes provider-reported and estimated values.
- Provider errors are safe and actionable.
- No claim of “fully private”, “offline”, or “zero cost guaranteed”.

## 13. Visual Anti-Patterns

Avoid:

- Decorative dashboards unrelated to chat.
- Excessive gradients, glows, and animations.
- Dense settings on the primary chat screen.
- Hidden destructive actions.
- Tiny low-contrast metadata.
- Auto-playing motion.
- Fake charts or quota balances.
- Unlabeled icon-only controls.
- Copying another product’s exact branding or layout identity.

## 14. Phase 03 Acceptance Checklist

- Responsive chat shell implemented.
- Sidebar, search, grouping, and conversation actions work.
- Composer send/stop behavior works.
- Markdown and Shiki code blocks render safely.
- Theme switching works.
- Empty/loading/error/interrupted states exist.
- Keyboard shortcuts and focus states work.
- Mobile drawer and composer behavior work.
- Mock data is labeled.
- Accessibility checks are recorded in `TESTING.md`.
