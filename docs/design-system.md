# PFIS Design System — "Passbook"

The canonical visual and interaction standard for the React app in `frontend/`. It replaces
`ui-ux-design-system-v2.md`, `ui-ux-visual-direction.md` and the other archived UI/UX notes in
`docs/archive/`. Workspace structure and release gates live in [ui-ux-masterplan.md](ui-ux-masterplan.md).

## Direction

PFIS should feel like a well-kept passbook: quiet, exact and trustworthy. The user is checking whether
they are safe this month and settling what is due. Numbers come first; words appear only when they change
a decision. Evidence is one click away (Disclosure, Sheet, tooltip), never inline by default.

## Tokens

Tokens are HSL triplets in `frontend/src/styles/index.css` and exposed through `tailwind.config.js`.
Feature code uses semantic names (`bg-card`, `text-muted-foreground`, `border-border`, `text-primary`),
never raw colours.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--background` / `--canvas` | `210 25% 97%` | `222 16% 7%` | Page canvas (cool cheque-paper neutral) |
| `--card` / `--surface` | `0 0% 100%` | `222 14% 10%` | Containers |
| `--foreground` | `218 30% 14%` | `214 20% 93%` | Registrar ink |
| `--muted-foreground` | `216 14% 36%` | `216 12% 67%` | Secondary text (AA on canvas and card) |
| `--border` | `214 18% 88%` | `222 10% 19%` | 1px structure |
| `--primary` / `--jade` | `159 65% 21%` | `152 46% 56%` | The one action accent; positive money |
| `--intelligence` | `248 37% 49%` | `248 62% 75%` | Model-derived / AI signals only |
| `--warning` | `32 90% 28%` | `38 75% 62%` | Due soon, needs attention |
| `--danger` | `4 62% 42%` | `6 70% 68%` | Overdue, destructive, errors |
| `--info` / `--settlement-blue` | `208 60% 36%` | `206 60% 68%` | Neutral informational status |

Rules:

- **No tinted container fills.** Containers are `rounded-xl border border-border bg-card`. Status is
  carried by text colour, an icon, a badge, or a coloured border — not a `bg-*/5`/`bg-*/10` panel.
- Badges and the active navigation item are the only places a tinted background is allowed.
- Both light and dark themes are supported; every new surface must be checked in both.

## Typography

Manrope Variable (already bundled), tabular figures for money (`tabular-nums`).

| Role | Class | Weight |
|---|---|---|
| Page title (top bar) | `text-lg` | `font-semibold` |
| Section heading (h2) | `text-base sm:text-lg` | `font-semibold` |
| Sub-heading (h3) | `text-base` or `text-sm` | `font-semibold` / `font-medium` |
| Body and helper text | `text-sm` | normal |
| Labels, list titles, links | `text-sm` | `font-medium` |
| Money, hero figures | `text-2xl`–`text-4xl` | `font-semibold` |
| Tiny meta (timestamps, counts in a row) | `text-xs` | normal |

- `text-xs` is never used for a full sentence.
- No `font-bold`/`font-extrabold`; no uppercase eyebrows or arbitrary `tracking-[…]`.
- Sentence case for titles, buttons and labels. Titles ≤ 5 words.

## Spacing, radius, depth, motion

- 4px base. Inline gaps 8px, stacks 12px, groups 24px, sections 32–40px. Page gutter 24/32px.
- Radius: controls `rounded-lg` (8px), containers `rounded-xl` (12px), pills `rounded-full`. Nothing else.
- Depth is borders-first. Shadows only for overlays (dialogs, menus, popovers, command palette).
- Motion 120ms for hover/press, 200ms for panels and disclosures, ease-out. `prefers-reduced-motion`
  removes non-essential movement.

## Components

One implementation per job. Prefer these before writing local markup.

| Need | Component | Location |
|---|---|---|
| Page title, period/as-of, actions | App shell top bar (`PageHeader`) | `components/system/PageHeader.tsx` |
| Titled group with one helper line | `Section` | `components/system/PageHeader.tsx` |
| Bordered container | `Panel` | `components/system/PageHeader.tsx` |
| Money with provenance mark | `Money`, `ProvenanceMark` | `components/system/Money.tsx` |
| Balance − commitments − reserves = safe | `SettlementLine` | `components/system/SettlementLine.tsx` |
| Labelled figure, figure group, key-value list | `Stat`, `StatGroup`, `KeyValueList` | `components/system/Stat.tsx` |
| List row with amount | `LedgerRow` | `components/system/FinancialPrimitives.tsx` |
| Accessible chart with data table | `ChartFrame` | `components/system/FinancialPrimitives.tsx` |
| Progressive disclosure | `Disclosure` (`inline` / `panel`) | `components/ui/Disclosure.tsx` |
| Info / attention / critical notice | `Callout` | `components/ui/Callout.tsx` |
| Loading | `Skeleton`, `SectionSkeleton` | `components/ui/Skeleton.tsx` |
| Empty / error | `EmptyState`, `ErrorState` | `components/ui/Skeleton.tsx` |
| Dialogs | `Dialog` | `components/ui/Dialog.tsx` |
| Menus | `MenuRoot`/`MenuTrigger`/`MenuContent`/`MenuItem` | `components/ui/Menu.tsx` |
| Filters / toggles (not navigation) | `Segmented` | `components/ui/Segmented.tsx` |
| Status pill | `Badge` | `components/ui/Badge.tsx` |

Notes:

- `Disclosure` unmounts its content while closed. Tests must open it before querying hidden content.
  Use `variant="panel"` for a bordered group, `inline` for a quiet toggle inside content, and `meta` for
  a right-aligned count or status.
- Navigation between views is owned by the app shell sidebar (desktop) and view tabs (mobile).
  Do not add page-level tab strips for navigation.

## Content rules

- At most one helper line per section (≤ 90 characters).
- Numbers before words. Caveats about provenance go behind `Money`/`Disclosure`, not inline prose.
- One primary button per view; extra secondary actions move into a menu or the section action slot.
- Empty state: one sentence plus one action. Error: what happened plus one recovery action.
- Internal vocabulary (DLQ, fallback rate, calibration, product boundary) appears only in
  Settings › Advanced.
- Never render credentials, OAuth codes or full raw email bodies; inbox lists show subject, sender and time.

## Review checklist

Before a UI change is complete, check: both themes; 360 / 768 / 1440 widths without horizontal overflow;
keyboard path and visible focus; labels and `aria-*` on custom controls; loading, empty, error states;
copy against the content rules; the bundle budget (`node scripts/check-bundle-budget.mjs`).
