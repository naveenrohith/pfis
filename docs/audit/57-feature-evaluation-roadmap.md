# 57 — Feature Evaluation, Improvement Roadmap, and Progress Tracker

Status: living document. Companion to
[55-project-state-and-cleanup.md](55-project-state-and-cleanup.md) (P0 reliability work) and
[56-ui-revamp-proposal.md](56-ui-revamp-proposal.md) (Today / Activity / Plan / Insights / Data
information architecture). This document doesn't repeat their items. It scores every implemented
feature against its purpose, records what was changed in this pass, and lists what remains.

Maturity scale: 1 = placeholder, 2 = basic, 3 = works for the happy path, 4 = robust with
known gaps, 5 = mature. Complexity: S (< 1 day), M (1–3 days), L (> 3 days).

## 1. Feature Inventory and Evaluation

### 1.1 Ingestion and data quality

| Feature | Purpose / problem | Current implementation | Maturity | Key limitations | Recommended improvements and value additions | Impact | Cx | Priority |
|---|---|---|---|---|---|---|---|---|
| Gmail OAuth | Securely connect a mailbox without credentials | `api/routes/gmail.py`, `services/gmail/*`; PKCE + state, encrypted tokens | 4 | Reconnect UX is generic; revoked-grant recovery is not proactive | Detect `invalid_grant` and surface a "reconnect" action in sync health | Fewer silent sync stops | S | Medium |
| Connector sync (Gmail, demo) | Pull bank alerts into raw evidence | `services/connectors/*` → `SourceRecord` → `ingestion/persistence.py` | 4 | Fallback cursor gaps (audit 55 P0) | **Done:** sync route maps revoked auth to 409 "reconnect", transient/rate limits to 503 via the shared connector classifier (was a generic 500). **Next:** finish cursor work | Users know what to do when sync fails | S–M | High |
| Source persistence and dedup | Store each message once per user | Savepoint per record; **was** 1–2 lookups per record | 4 (was 3) | Per-record lookups made 500-message syncs issue ~1,000 extra queries | **Done:** batch-load known message IDs once (chunked IN), track in-batch repeats | Faster syncs and less DB load | S | High |
| Email classification | Skip non-financial mail | Sender/subject heuristics | 3 | No learning from user "not financial" signals | Feed review outcomes into a per-user sender allow/deny list | Less review noise | M | Medium |
| Parser pipeline | Turn alerts into transactions | Registry of bank parsers + generic fallback, validation, DLQ, replay | 3 | Generic fallback assigns "Others"; failure triage is manual | Parser-coverage report by sender; one-click "reprocess after parser fix" in UI | Higher automatic coverage | M | High |
| Pipeline metrics | Show parser health | **Was** loading every `PipelineEvent` row into Python | 4 (was 3) | Memory/latency grew linearly with history; month filter blocked index use | **Done:** SQL aggregation, payload loaded only for parsed events, UTC range filter | Constant-memory health endpoint | S | High |
| Merchant normalization and categorization | Clean names, assign categories | Built-in maps + exact user rules | 3 | Corrections don't create reusable rules; no fuzzy matching | Learn a merchant→category rule from repeated corrections (with an undo option) | Corrections are made once, not monthly | M | High |
| Deduplication (transaction level) | Avoid double counting across sources | Reference key, then exact fingerprint | 3 | Exact-match only; near-duplicates (±1 day, rounding) slip through | Bounded fuzzy candidate window with review instead of auto-merge | Cleaner ledger | M | Medium |
| Statement import (HDFC/generic deposit) | Anchor balances from statements | Text extractors, fail-closed validation | 3 | Narrow layouts; no PDF guidance | Layout-detection diagnostics shown to the user; more bank layouts | Fewer failed imports | L | Medium |
| Jobs and auto-sync | Run long work out of request path | Leased jobs, durable account claim | 4 | Lease fencing and stuck-claim recovery are in progress (audit 55 P0) | Finish P0; expose job history in Data view | Trustworthy background work | M | Critical (owned by audit 55) |
| Portable export / deletion | Data ownership | Export builds full tables in memory; deletion is cascaded | 3 / 4 | Export memory is unbounded for large ledgers | Stream export per table | Scales with history | M | Medium |

### 1.2 Financial position and planning

| Feature | Purpose / problem | Current implementation | Maturity | Key limitations | Recommended improvements and value additions | Impact | Cx | Priority |
|---|---|---|---|---|---|---|---|---|
| Account position | Trustworthy current balance per account | Verified anchor + settled activity, freshness, coverage reason codes | 4 | Bulk path (`account_positions`) disagreed with the single path for unanchored accounts | **Done:** bulk path gates coverage/source state on a verified anchor, matching single-path behavior | Accounts list, reconciliation, and Horizon now agree with account detail | S | High |
| Net worth | Whole-picture balance | Sum of eligible positions | 3 | Single-currency assumption; ineligible accounts are excluded silently | Show excluded-account count and reason in the response/UI | Transparency | S | Medium |
| Financial Horizon | Short-range cash outlook | Positions + recurring + card dues | 3 | N+1 position queries; one runway computation per card | **Done:** bulk positions. **Next:** batch card runway | Faster Plan view | S / M | Medium |
| Card planning and runway | Avoid late payments and interest | Card due projection, payment scenarios | 3–4 | Per-card computations; no reminder delivery | Batch runway; due-date alerts (see Alerts) | Prevents fees | M | High |
| Reconciliation quality | Find balance gaps | Position vs. observed balances | 3 | Backend endpoint has no UI consumer | Surface in Data → Sources health | Users can fix gaps | S | Medium |
| Budgets and goals | Spending limits and savings targets | CRUD + progress | 2–3 | No pacing ("on track by day 18?"); no rollover | Daily pacing and projected end-of-month status | Actionable budgets | M | High |
| Household | Shared finances | Frontend references `/households`; backend scope is limited | 2 | Unclear product contract | Define the contract before more UI investment | Avoids dead UI | — | Deferred |

### 1.3 Intelligence and reporting

| Feature | Purpose / problem | Current implementation | Maturity | Key limitations | Recommended improvements and value additions | Impact | Cx | Priority |
|---|---|---|---|---|---|---|---|---|
| Dashboard summary | Monthly snapshot | Aggregates over `Transaction` | 4 (was 3) | Month filters used `extract()`, defeating `ix_txn_user_date` | **Done:** half-open date-range predicate shared via `transaction_aggregates.in_month_predicate` | Index range scans on every monthly read | S | High |
| Insights | Explain what changed | Period comparisons, category deltas | 3 | Descriptive only; "why" is limited to category deltas | Merchant-level drivers ("+₹2,100 from 3 new Swiggy orders") | Actionable explanations | M | High |
| Guidance | Next best actions | Rules over period aggregates | 3 | Evidence is period-level only | Link each item to the transactions that triggered it | Trust and drill-down | M | Medium |
| Reports (monthly, HTML) | Shareable monthly review | Aggregates + HTML render | 3 | HTML report has no UI entry point | Add "Download monthly report" in Insights | Uses existing work | S | Medium |
| Recurring / subscriptions | Detect repeating charges | Three separate detectors (insights, subscriptions, card projection) | 3 | Duplicated logic produces inconsistent results | One shared recurring detector used by all three | Consistent answers, less code | M | High |
| Grounded query ("ask") | Natural-language questions | Regex intent router | 2 | Brittle phrasing coverage | Expand the intent grammar with tests; return the evidence used | Fewer "I don't know" answers | M | Low |
| Alerts | Proactive notification | In-app state only | 1–2 | No delivery channel | Due-date and anomaly digest (in-app first, email later) | Prevents missed payments | L | Medium |
| Readiness gates | Hide numbers that aren't trustworthy | Readiness flags on read models | 3 | Reasons not always shown to the user | Always pair a hidden number with a "fix it" action | Fewer dead ends | S | Medium |

### 1.4 Frontend experience

| Feature | Purpose | Maturity | Key limitations | Recommendation | Priority |
|---|---|---|---|---|---|
| Activity / ledger | Review and correct transactions | 3 | Monthly list query capped at `limit=200` (`features/.../queries.ts`), which can silently truncate busy months | Paginate or fetch until exhausted, with a visible count | High |
| Bulk edit | Fix many rows at once | 2 | Bulk update endpoint has no complete UI flow | Multi-select + category/merchant bulk actions | Medium |
| Quick add | Manual cash entries | 3 | Hidden on mobile | Expose in mobile navigation | Medium |
| Import / sources | Connect and import | 3 | Flow is split across views | Covered by audit 56 Data view | Medium (audit 56) |
| Navigation / deep links | Shareable state | 3 | Partially hash-based | Covered by audit 56 | Medium (audit 56) |

## 2. Cross-Feature Findings

1. **Duplicated monthly aggregation semantics.** Report, insights, dashboard, and intelligence
   each built their own month filter with `extract()`. They now share `month_date_bounds` /
   `in_month_predicate` in `transaction_aggregates.py`, as does guidance. `transaction_service.py`
   still uses `extract()` (deferred, see tracker).
2. **Two definitions of an account position.** The bulk and single position paths applied
   coverage and source-state rules differently, so the accounts list and Horizon could
   disagree with account detail. They are now aligned and covered by a parity test.
3. **Three recurring-charge detectors** (insights, subscriptions, card projection). They should
   converge on one service. This is the largest remaining consistency risk in intelligence output.
4. **Corrections don't feed learning.** User corrections update one row but don't teach
   categorization, classification, or dedup. A shared "user rule" path would improve parser,
   insights, and budgets together.
5. **Backend capabilities without a UI** (reconciliation quality, monthly HTML report,
   pipeline reprocess, forecast backtest). Surface these through the audit 56 Data and Insights
   views rather than building new features.

## 3. Prioritized Roadmap by Category

- **Essential refinements:** Gmail sync error mapping (High, done); ledger pagination beyond 200
  (High); finish audit 55 P0 job/auto-sync/cursor work (Critical, owned there).
- **Capability enhancements:** correction → rule learning (High); merchant-level insight drivers
  (High); budget pacing (High); guidance evidence links (Medium).
- **Value additions:** due-date/anomaly alerts (Medium); surface existing backend reports and
  reconciliation in the UI (Medium); excluded-account transparency in net worth (Medium).
- **Performance optimizations:** batch dedup (done); SQL pipeline metrics (done); month range
  predicates (done; two files pending); Horizon bulk positions (done); batch card runway (Medium);
  streaming export (Medium).
- **Innovative enhancements:** unified recurring detector producing a forward cash calendar
  shared by Horizon, card planning, and subscriptions (High value, M–L).

## 4. Progress Tracker

| Item | Status | Evidence / justification |
|---|---|---|
| Feature inventory (ingestion, intelligence, frontend) | Analysis completed | Sections 1–2 |
| Batch source dedup (`ingestion/persistence.py`) | Verified | `test_batch_dedup_uses_one_lookup_for_mixed_new_existing_and_repeated_ids` + existing ingestion safety tests |
| SQL pipeline metrics (`parser/pipeline.py`) | Verified | `test_pipeline_phase9.py`, `test_pipeline_metadata.py` |
| Month range predicates (dashboard/insights/report/intelligence) | Verified | `test_transaction_aggregates.py` + dashboard, insights, reports, intelligence, query budget suites |
| Bulk/single position parity (`financial_position_service.py`) | Verified | `test_bulk_positions_match_single_position_for_unanchored_connector_account` |
| Horizon bulk positions (`financial_horizon_service.py`) | Verified | `test_financial_horizon.py`, query budget suite |
| `extract()` removal in `guidance_service.py` | Verified | Guidance test suites (52 passed) |
| `extract()` removal in `transaction_service.py` | Deferred | File was being edited by a concurrent session during this pass; same mechanical change applies |
| Gmail sync error mapping (`api/routes/gmail.py`) | Verified | Revoked auth → 409 reconnect, transient/rate-limit → 503, user unavailable → 409; `test_gmail_sync_errors.py`; `docs/api-reference.md` updated |
| Correction → rule learning | Improvements identified | Touches `transaction_service.py` (concurrent edits) |
| Unified recurring detector | Improvements identified | Needs design across three services |
| Ledger pagination / bulk edit / mobile quick add | Improvements identified | Frontend under active UI revamp (audit 56); sequence after it |
| Job lease, auto-sync claim, Gmail cursor | Implementation in progress | Owned by audit 55 work |
| Alerts delivery | Deferred | Needs a delivery-channel decision (in-app vs. email) |
| Household | Deferred | Product contract undefined |
