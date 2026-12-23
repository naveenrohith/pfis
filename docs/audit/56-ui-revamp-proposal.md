# PFIS UI revamp proposal

**Recommendation:** Make the first screen a brief on what is safe to spend, what is due next, and what needs attention. Keep the five workspaces and make each one the clear home for a different financial question. PFIS already has financial evidence, correction flows, and planning models to support this. The design work is to make the right information available at the right moment.

This design assumes an individual with one or more accounts and cards who opens PFIS to check an upcoming bill, find a transaction, or decide what they can spend. India-first examples use INR, local dates and UPI. Use each account's real currency, configured financial day and user timezone in the product. The experience should feel as clear as a reconciled statement and as actionable as a short list of upcoming payments.

## What makes the current UI feel cluttered

| Surface | Current friction | Proposed change |
| --- | --- | --- |
| Shell | [SectionNav](../../frontend/src/app/SectionNav.tsx#L22) uses 9–10 px labels and action buttons for navigation. The mobile bar fits five destinations plus a sixth Quick Add target. The [global month selector](../../frontend/src/app/Header.tsx#L31) appears in views where it does not drive the content. | Use readable links with a stable active state. Keep five mobile destinations and put Quick Add in the header. Scope month controls to historical content. |
| Today | The [360 px baseline](../../frontend/e2e/premium-workspace.spec.ts-snapshots/today-workspace-mobile-360-win32.png) shows an empty account with multiple competing calls to action and the same evidence gap described several times. Zero spend and net flow look like established account health. Today also starts [cash plan and Horizon queries](../../frontend/src/features/today/TodayExperience.tsx#L65) for every Today view, even when their details are hidden. | One recovery action for a dominant blocker. Keep zero for explicitly scoped observed totals. Replace the redundant chart/pulse in empty states with a short setup path. Move full evidence and action history behind dedicated links. |
| Activity | [Activity](../../frontend/src/features/activity/ActivityExperience.tsx#L41) has Transactions, Review and Timeline. [Transactions](../../frontend/src/features/transactions/TransactionsSection.tsx#L335) has multiple search entry points, filters, and a separate mobile grouped render. Review can compete with duplicate in-page prompts. | Put one ledger search and one filter entry above the results. Keep review as a first-class queue. Move account, tags and note matching into a filter sheet. Benchmark the mobile list path with long imports. |
| Plan | [Plan](../../frontend/src/features/plan/PlanExperience.tsx#L112) shows a sticky stage nav plus five numbered step cards. [Commitments](../../frontend/src/features/plan/PlanExperience.tsx#L313) hides card work under a second layer of views. The global month can sit next to a current 30-day forecast. | Show safe-to-spend and upcoming commitments together first. Give Cards a direct view with card picker, issuer freshness and one key next action. Scope display to “As of” or “Next 30 days” rather than implying selected-month forecasts. |
| Insights | [Drivers, Categories and Merchants](../../frontend/src/features/insights/InsightsExperience.tsx#L55) make useful drilldowns, but those views can compete with analytics, “why it changed,” and recommendation explanations elsewhere. | Give Insights ownership of cross-period explanations. Lead with a single comparison, ranked contributors and a drill into matching ledger entries. |
| Data | [Data](../../frontend/src/features/data/DataExperience.tsx#L44) combines connection management, repair, diagnostics, and privacy. Header and Data both offer sync. [Diagnostics](../../frontend/src/features/data/DataExperience.tsx#L126) exposes multiple operator-facing panels at once. | In the main view show source status, last successful sync, import, and the next recovery action. Give import its own guided flow. Put operational detail in Diagnostics and preferences/privacy in the account menu as well as via their existing destination. |

Evidence comes from source and checked-in visual baselines, including [Today mobile](../../frontend/e2e/premium-workspace.spec.ts-snapshots/today-workspace-mobile-360-win32.png). The [Today desktop](../archive/prototypes/experience/today-desktop.png) and [Plan mobile](../archive/prototypes/experience/plan-mobile.png) archive images show the earlier design intent. They are prototypes and contain illustrative data. Current browser measurements and usability times remain to be collected.

## Navigation and page ownership

| Destination | First question | Landing and wayfinding |
| --- | --- | --- |
| **Today** | What should I do first? | One brief, up to three upcoming events with amounts where known, and one primary action. “Why this?” reveals evidence. Action history remains one link away. |
| **Activity** | What moved, and is it correct? | Transactions and Review receive equal navigational clarity. Show an actionable review count with a defined scope. Keep Timeline behind a secondary link and preserve its direct address. |
| **Plan** | What can I spend and what is due? | Overview, Accounts, Cards, Commitments and Outlook as direct destinations. Open a useful view immediately without stepping through an ordered series. Keep budgets and household under their relevant views. |
| **Insights** | What changed and what drove it? | “This month vs previous month” with matched periods when needed, then contributors and merchant/category drilldowns. Preserve category and merchant direct links. |
| **Data** | Is my information current and complete? | Connections and Imports first. Troubleshoot opens Diagnostics. Preferences and privacy are accessible from Data and the account menu. |

Keep the existing hashes such as `#cards`, `#review`, `#transactions`, `#cash-plan`, `#settings` and old workspace aliases. Use actual links for destinations and buttons for commands. Preserve modifier-click, Back/Forward, refresh, and selection encoded in the URL. Extend the current [navigation map](../../frontend/src/app/workspaceNavigation.ts) and [state/history behavior](../../frontend/src/app/DashboardUiContext.tsx) with one canonical destination per action. Filter links can encode supported IDs and general filters. Keep private free text, notes, email subjects and account identifiers out of analytics and URL state where sharing or persistence could expose them. Use focus return and scroll restoration for ledger drilldowns, sheets, and dialogs.

### Page composition

**Desktop Today**

```text
PFIS  Today  Activity  Plan  Insights  Data              Search   + Add   Account
Today                                              Updated 9:42 AM · 2 of 2 sources

Safe to spend until 24 December      | Next up
₹8,420                                | 18 Dec   Card statement due       ₹3,200
After known bills and your buffer     | 21 Dec   Internet                     ₹799
Why this?                             | 24 Dec   Expected salary            —

Needs attention
Confirm your card payment                          Review payment →

This month · Dec 2026
Spending increased ₹2,150 · Groceries explains most of the change → Insights
```

At 360 px, move the timestamp into the summary, stack the primary amount, action and up to three dated rows, and keep only the five destinations in the fixed bottom bar. “This month” is secondary. In an empty first session replace the amount and action with “Bring in your first activity” and one import or connection CTA with a secondary manual entry link. After import, lead with the task that unlocks the next meaningful decision. The amounts above illustrate layout.

**Activity** uses a compact, scannable ledger with a persistent desktop detail pane and a mobile detail sheet. Preserve visible merchant, date, amount, currency, pending/settled status and account context. From Review, users can confirm, correct or defer with focus moved to the next item; an actionable filter remains when returning. Group aged duplicates and transfers only when matching evidence supports it. Keep bulk selection explicit, with changed item count and a resulting receipt.

**Plan** starts with the current date, usable balance if ready, the next obligations and the reason any figure is unavailable. Cards shows due amount, date, limit, utilization and source in one compact block. Open card details to find history, daily runway, minimum-versus-total scenarios and payment evidence. Forecasts and hypothetical routing appear in Outlook or as deep links from the relevant card. Retain budgets, household scope and net worth as explicit secondary views.

**Insights** leads with a matched-period comparison and the largest contributors. Clicking a contributor opens the same ledger filter that produced it. Charts provide labels, direction and a data table, including explicit carryover or excluded transactions where relevant.

**Data** starts with last successful refresh and the status of each source. Use the same import flow for uploads and Gmail attachments: select source → inspect and choose compatible account → confirm or route to review → receipt → matching ledger. Preserve duplicate protection, evidence and reconnect recovery. Retain export, raw-mail retention and deletion with their existing confirmation and data ownership rules.

## The signature interaction

**“Why this amount?”** opens a reusable evidence panel from Today, Plan, Cards and Insights. It shows the dated amount, the source and its freshness, then the small number of facts that explain it. On desktop it opens beside the current decision. On mobile it opens as a focus-managed sheet with a visible close control.

For safe-to-spend, show the source balance, committed outflows and the buffer using the backend model's existing formula and readiness. If a balance is missing, give the destination and action that repairs it. For a forecast, show date range and expected range with supporting examples. For a card due, show issuer statement date and label settled ledger movements and user-reported balances by provenance. For a recommendation, link the reviewed transactions, policy, or signal that triggered it and display impact only when supported.

| Evidence state | UI behavior |
| --- | --- |
| Confirmed | Lead with the amount, source, and relevant date. Link to the supporting facts. |
| Estimated | Show the range and the reason for uncertainty. Keep estimates visually distinct with text and a marker treatment. |
| Stale | Show the last trustworthy value with its as-of date when supported. Surface refresh or reconnect with the source that needs action. |
| Incomplete | Name the most useful missing item and link directly to repair. Withhold a recommendation or a calculated value when readiness is insufficient. |
| Unavailable | Explain what could not load and give a focused retry. Preserve independently loaded sections. |

Pick at most one primary action using deterministic rules. A data blocker comes first when it prevents a trustworthy decision. A verified time-sensitive obligation can lead when its details are present. Review or cleanup follows when it changes a decision. Use stable ordering within a priority group and retain existing accepted, snoozed and dismissed decisions. If no actionable item exists, say what PFIS checked and keep the view short. Search can recognize supported intents such as “card payments last month” and translate them into visible filters. Start with grounded results and commands backed by existing data, adding free-form explanations only where they can cite attributable facts. Payment and other financial writes still require deliberate user confirmation and an outcome receipt.

## Visual and interaction direction

- Build around statement paper, ledger ink, cleared transactions, pending marks, due dates and issuers. Proposed palette for validation: statement paper `#F6F4EE`, sheet `#FDFCF8`, ledger ink `#172821`, selected/action green `#145A43`, pending amber `#825918`, and overdue oxblood `#A23933`. Derive accessible foreground and surface pairs in both themes from PFIS's existing tokens.
- Retain Manrope for concise display headings and use the system UI stack for compact labels and ledger rows. Use tabular numerals, right-aligned amount columns, readable type at all breakpoints and localized values. Prefer a quiet surface, simple separators and one accent.
- Use one dominant amount or decision per page, ranked rows where comparison matters, and visible source information instead of large sections explaining navigation. Replace decorative score tiles with dated monetary facts. Use concise status text plus icon or line style.
- A simple dated series of verified and expected payments is more useful on Today than a generic score or chart. Put richer charts in the workspace where users can act on them.
- Show focus and hover explicitly. Use 44 px minimum targets where practical, test at 200% zoom, account for safe areas above mobile navigation, announce async updates, and return focus. Preserve native scroll and reduced motion. Test repeated or long merchant names, large amounts, negative values, custom currency and missing data.
- Use the existing app shell, primitives and React Query. Measure route-load requests before and after. Keep queries for the active view parallel, reuse cached read models, avoid polling a hidden tab, and lazy-mount heavy evidence and chart views. Profile long ledger lists with pagination or virtualization only where measurement supports it.

## Implementation sequence and acceptance

| Slice | Deliverable | Demonstration |
| --- | --- | --- |
| Shell + Today | Readable nav, quiet header, brief and evidence panel, one recovery action. | On 360 px, answer “Can I spend?” or find the exact missing input from the first screen. Prove empty, fresh, stale, mixed-error, and outgoing-payment states. |
| Activity | Search, filters, ledger detail and Review queue. | Find and correct an item with keyboard or touch. Confirm browser Back restores filters, reviewed selection and scroll. Test long import and mobile ledger rendering. |
| Plan and Cards | Direct bank/card/commitment views, trust state, scenario drilldowns. | Open a card link directly, inspect its source-backed due date and compare scenarios. Verify unknown values remain unavailable and no preview writes ledger data. |
| Insights | Period scope, rank drivers and drill into transactions. | Reconcile the totals of an explanation with its linked transactions and visible date/amount scope. Test empty, partial and negative deltas. |
| Data and release | Source health, import journey, recovery, privacy and technical diagnostics. | Import from Gmail or PDF, recover from disconnect, reach the receipt and matching review. Confirm that retry/throttle/partial states are truthful and user privacy controls still work. |

Use five scenario-based tasks at 360, 768 and 1440 px in both themes. Benchmark time to find the next bill, time to locate a transaction, successful review completion, time to repair failed import and whether users can correctly explain an unavailable safe-to-spend amount. Candidate targets for the first usability pass: 4 of 5 participants find the next bill and its evidence without help, 4 of 5 complete a review, and median time to first useful answer ≤15 seconds. Establish comparable baseline timings before claiming improvement.

Gate each slice on keyboard navigation, visible focus, stable links, zoom and accessible data states. Run axe with zero serious or critical violations on those flows and confirm mobile forms and charts manually. Preserve the existing 100 KB initial route and 130 KB single lazy chunk ceilings with a working target of ≤95 KB initial gzip. Verify staging against the masterplan targets of Lighthouse Performance ≥90 and Accessibility ≥95, LCP ≤2.5 s, INP <200 ms and CLS <0.1. Run automated checks on fixed fixtures and confirm real-user metrics with consent and sufficient coverage before inferring production performance.

The proposal keeps React/Vite, current financial read models and the five existing destinations. The first implementation decision is to give the shell and Today their new hierarchy together. The [repository audit](55-project-state-and-cleanup.md) identifies release and integration work that can advance in parallel.

Review benchmark: [Vercel Web Interface Guidelines](https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md).
