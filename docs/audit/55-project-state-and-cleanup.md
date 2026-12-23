# PFIS project state and cleanup audit

**Snapshot:** 16 December 2026. Local `main` at `0d87d68`. Live GitHub `main` at `61a8e79`. See the [UI revamp proposal](56-ui-revamp-proposal.md) for the product and interaction plan.

PFIS has a clean working tree and a substantial working product. The open engineering work is concentrated in two unpublished Gmail/Horizon commits, two feature PRs, failing dependency-update PRs, and release and recovery gaps. The completion waves and earlier UI redesigns are already integrated. Recovering them as a group would replay work that main already contains.

## Repository inventory

The tracked baseline contains 777 files. The review covered the repository structure, runtime entry points, service and UI composition, migrations, test and CI definitions, operating documents, and branch deltas. Local environment files, database contents, and private financial records were excluded from inspection.

| Area | Current baseline | Cleanup disposition |
| --- | --- | --- |
| `backend/` | FastAPI routes, SQLAlchemy models, PostgreSQL/Alembic, ingestion and read models. Gmail and PDF import feed classification, parsing, normalization, review and downstream insights. | Keep the existing stack. Verify job ownership and restart recovery, then fix those boundaries with PostgreSQL tests before a multi-worker rollout. |
| `frontend/` | React/Vite shell, five workspaces, React Query, shared UI primitives, 165 passing component/unit tests. | Simplify the landing experience in each workspace and preserve source-backed calculations and deep links. Address accessibility and bundle headroom alongside the shell. |
| `tests/`, `frontend/e2e/`, `scripts/` | Backend pytest, parser corpus, regression and release scripts, Playwright fixture-driven browser tests. Separate authenticated integration work is in PR #12. | Keep the two browser test purposes explicit. Integrate a current-head real-API journey before relying on old green PR status. |
| `.github/`, `supabase/` | CI covers lint, format, types, parser evaluations, dependency checks, PostgreSQL migration/runtime, coverage and browser regression. Supabase supplies local PostgreSQL. | Restore current-head CI as a shared release reference. Keep staging promotion and provider evidence in the protected release workflow. |
| `docs/`, `agents/` | 110 tracked docs files, including archived prototypes and 54 numbered audits before this report. Several UI plans and implementation records describe different historical states. | Maintain one current state and one active UI plan. Mark older design plans as historical, with links to the current plan, and preserve past evidence. Resolve the ownership of `data_model.md` and `data-models.md` after mapping incoming links. |
| Local-only files | Ignored caches, build outputs, test artifacts, two legacy SQLite-named files under `backend/`, an ignored backups directory, and private environment files. Git issued access warnings on several historical test output directories. | Classify by origin and owner first. Stale generated files can be inventoried for cleanup. Backups and databases require a retention decision. Store new run artifacts outside the source tree or in an ignored directory. |

## Git disposition

One checked-out worktree, no staged, unstaged or untracked source changes at the start, and one stash. GitHub REST returned 21 PR records, including 10 merged PRs, two closed unmerged dependency updates and nine open PRs. The live server advertised 18 heads. One live Dependabot head was absent from the local cache, and two closed Dependabot heads were still cached locally. GitHub links below give the historical run and PR records.

Counts are **local-main-only / branch-only** commits by ancestry. Squash integration can leave branch-only commits even when the resulting content has already landed.

| Ref | Tip | Counts | Status and disposition |
| --- | --- | --- | --- |
| `main` and `origin/main` | `0d87d68` / `61a8e79` | 2 / 0 | Review and deliver `f3c91d2` (Gmail throttling classification and Horizon copy) and `0d87d68` (Gmail backfill skips stored mail and waits after quota pressure) together. Diff is 17 files. [Remote main CI](https://github.com/naveenrohith/pfis/actions/runs/37034714259) passed for `61a8e79`. |
| `chore/pfis-phased-integration` | `2877437` | 62 / 0 | Ancestry-merged. Retire from the active branch list after owner approval. |
| `codex/ui-ux-redesign` | `a906509` | 37 / 0 | Ancestry-merged. [PR #4](https://github.com/naveenrohith/pfis/pull/4) |
| `codex/financial-state-sync` | `51424bc` | 46 / 1 | Patch-equivalent to squash `44cc9a5` by `git cherry`. [PR #5](https://github.com/naveenrohith/pfis/pull/5) |
| `codex/ui-ux-pages` | `7d517b3` | 36 / 2 | Branch tree equals squash `f6f809d` by an empty tree diff. [PR #6](https://github.com/naveenrohith/pfis/pull/6) |
| `fleet/pfis-completion-wave-1` | `5fabb8d` | 27 / 0 | Merged deterministic intelligence, financial truth, frontend, and ops work. [PR #7](https://github.com/naveenrohith/pfis/pull/7) |
| `fleet/pfis-completion-wave-2` | `5c4d697` | 19 / 0 | Merged preference policies, readiness, search, subscriptions, and Today Horizon work. [PR #8](https://github.com/naveenrohith/pfis/pull/8) |
| `fleet/pfis-completion-wave-3` | `0342bf8` | 10 / 0 | Merged Plan journey, Insights narrative, Data recovery, and Activity search. [PR #9](https://github.com/naveenrohith/pfis/pull/9) |
| `codex/gmail-statement-import` | `a313a88` | 3 / 0 | PDF attachment import is merged. Validate reconnect and upload fallback in future UI work. [PR #10](https://github.com/naveenrohith/pfis/pull/10) |
| `codex/e2e-testing` | `166eb44` | 9 / 9 | Active. 30 files, +2,930/−91. Historical CI passed. GitHub reports merge conflicts. Port test infrastructure with current dependency pins and treat parser/budget/API behavior changes as separately reviewable. [PR #12](https://github.com/naveenrohith/pfis/pull/12) · [CI](https://github.com/naveenrohith/pfis/actions/runs/36768915311) |
| `codex/pfis-security-lab` | `e1e5e28` | 9 / 44 | Active. 63 files, +11,217/−24. GitHub reported clean mergeability against remote main and historical CI passed. The runtime requirements file matches main. Review separately for isolation, release/runtime boundaries and ownership. [PR #13](https://github.com/naveenrohith/pfis/pull/13) · [CI](https://github.com/naveenrohith/pfis/actions/runs/36912908303) |

The older PR branches for merchant financial intelligence, production release operations and Supabase PostgreSQL (PRs #1–#3) have no live head and their merges are in main. The missing head called `codex/pfis-uiux-overhaul` also has its recorded tip `90ca7c0` in main ancestry. Its [masterplan introduction](../ui-ux-masterplan.md#quiet-ledger-overhaul-record) still points at the historical integration branch as the current source of truth. `stash@{0}` contains seven generated Lighthouse reports and no tracked or staged source edits. Preserve them until the release owner has decided whether they are evidence worth retaining.

### Dependency branches

| PR | State | Last observed failure or disposition |
| --- | --- | --- |
| [#21 cross-spawn](https://github.com/naveenrohith/pfis/pull/21) | Open, live-only tip `8f3d031` | Node audit. Prioritize investigation alongside the current lockfile audit. |
| [#20 Zod](https://github.com/naveenrohith/pfis/pull/20) | Open `4668246` | Node audit. Recheck schema and form validation against a refreshed base. |
| [#19 Black](https://github.com/naveenrohith/pfis/pull/19) | Open `a0e1882` | Integration inventory and Node audit. Re-run format and inventory independently from Node updates. |
| [#18 Vite](https://github.com/naveenrohith/pfis/pull/18) | Open `ddc24a6` | Node audit. Re-check production output and bundle budget. |
| [#17 Tailwind / postcss-selector-parser](https://github.com/naveenrohith/pfis/pull/17) | Open `80e4631` | Node audit and backend coverage. Tailwind 3 to 4 is a migration with visual risk. Defer or scope independently of the revamp. |
| [#16 source-map-js](https://github.com/naveenrohith/pfis/pull/16) | Open `5665314` | Node audit. Validate as a lockfile-only upgrade against a refreshed base. |
| [#15 pytest](https://github.com/naveenrohith/pfis/pull/15) | Open `92f5577` | Python dependency installation. Resolve constraints and run the complete PostgreSQL suite separately from product work. |
| [#14 Black 26.3.1](https://github.com/naveenrohith/pfis/pull/14) | Closed, cached `946a529` | Superseded candidate. |
| [#11 PyJWT 2.15.0](https://github.com/naveenrohith/pfis/pull/11) | Closed, cached `da3dff9` | Main pins 2.15.1. Keep that baseline when reconciling earlier branches. |

All seven open dependency branches have an ancestry count of 2/1, including the live-only commit whose parent was verified through GitHub. Closed cached PyJWT is 9/1 and closed cached Black is 2/1. The current frontend lockfile audit also fails. A failed audit job alone does not establish that its PR introduced the problem.

## Findings that affect delivery

| Priority | Finding | Evidence and acceptance |
| --- | --- | --- |
| P0 for multi-replica rollout | A new instance can reclaim jobs that another instance still owns. | Startup calls recovery in [main.py](../../backend/app/main.py#L119). [Job recovery](../../backend/app/services/job_service.py#L94) selects every running job, and [completion](../../backend/app/services/job_service.py#L509) saves without proving ownership of the current lease. Preserve valid leases and fence terminal writes by claim, including error handling. Prove with live-lease, expired-lease and stale-worker PostgreSQL cases. Static finding. |
| P0 for reliable auto-sync | A crashed Gmail sync can remain stuck in running, and separate schedulers can claim the same account. | The [coordinator](../../backend/app/services/ingestion/coordinator.py#L63) commits running before provider work. The [scheduler](../../backend/app/services/auto_sync_service.py#L69) uses process-local ownership and excludes running accounts. Durable compare-and-set claim, expiry and recovery should support restart, overlap, disconnect, and rate-limit cases. Static finding. |
| P0 for ingestion completeness | Gmail fallback can miss messages after an expired cursor or partial batch and still advance the checkpoint. | The [coordinator](../../backend/app/services/ingestion/coordinator.py#L73) writes the new attempt time before fetching. [Fallback](../../backend/app/services/connectors/gmail_connector.py#L144) reads that field and applies a one-day overlap, and returns a replacement cursor even when coverage is truncated. The [commit](../../backend/app/services/ingestion/coordinator.py#L182) advances the cursor after tracking batch errors. Preserve the last completed boundary, make truncation resumable, and durably account for failed records before cursor promotion. Prove with expired cursor, multi-day gap, partial fetch and retry cases against synthetic Gmail responses. Static finding. |
| P1 release gate | The current frontend lockfile fails the same severity threshold used by CI. | `npm audit --audit-level=high` returned 1 critical, 4 high and 13 moderate package findings. Direct high findings include Vite and Zod, and the critical finding is transitive `cross-spawn`. The separate `--omit=dev` run reported one high finding, Zod. Resolve and test narrowly through reviewed lockfile updates. Package severity does not establish runtime exposure. |
| P1 | Remote release baseline excludes two validated-in-progress local fixes. | Capture full current-head CI once the commits are delivered through review. Reconcile PR #12 against that baseline, preserve current PyJWT, and keep product behavior changes distinguishable from the harness. |
| P1 | Promotion and staging approval evidence is incomplete in repo records. | [Release record](../production-release-record.md) is a template. [Deployment](../deployment.md#L332) describes strict promotion and protected evidence outside ordinary CI. Record current-SHA staging smoke, visual/Lighthouse results, owner/rollback/restore evidence and gate outcome in the designated release system. Production readiness remains unverified by this audit. |
| P1 | Current visual and functional proof have different scope. | [CI script](../../frontend/package.json) omits `@visual` in its functional run. [Existing baselines](../../frontend/e2e/premium-workspace.spec.ts-snapshots) are Windows-named. Define an authoritative environment and compare both themes at 360/768/1440 widths, with mock-contract and real-API checks run independently. |
| P1 | UI has little initial script headroom and loads work for hidden views. | Production initial route is 99.5 KB gzip with a 100 KB limit. Today starts cash plan, horizon and recommendation-status work for all views. Keep shared data parallel, enable detail-only queries only when visible, and lazy-load evidence and chart routes. Verify with network traces and a target of ≤95 KB gzip to restore headroom. |
| P2 | Prior UI and intelligence delivery records are easy to misread as current scope. | [Masterplan](../ui-ux-masterplan.md#delivery-tracker) still has staging and phase 13 gates. The [data model guide](../data_model.md#L494) mentions local `create_all` even though [runtime](../../backend/app/database.py#L59) requires Alembic everywhere. The [audit index](README.md#L35) still marks the durable job queue out of scope. Date old assessments and keep one current backlog. Live connected accounts and analytics require the agreed provider, transport, consent and privacy controls. |

## Recommended sequence

1. Preserve the local Gmail/Horizon commits and land them through review on the current base. Triage the audit failure using the current lockfile and keep dependency changes narrowly scoped.
2. Take the durable jobs, Gmail recovery and cursor completeness gaps as a correctness packet. Verify concurrent instances, restart recovery, idempotent progress, no duplicate terminal decisions and no gaps across resumed imports.
3. Refresh PR #12 and prove one authenticated source-to-ledger-to-brief journey with a disposable, seeded PostgreSQL environment. Preserve PDF upload fallback, deep-link targets and invalidation behavior. Run the security tooling review on a separate track.
4. Consolidate the docs and past work inventory. Retire merged branches and generated artifacts only after the owner has confirmed retention. Preserve env files, database backups and the Lighthouse stash pending that decision.
5. Ship the UI proposal in vertical slices. Begin with shell and Today, then Activity review, Plan, Insights, and Data. Measure task success and staging release checks against the same exact revision.

## Verification

- Direct Git inspection covered status, ancestry, patch equivalence, tree equality, stash file names, live heads, PR states and CI job conclusions. `git diff --check origin/main..main` passed. Inventory assigned all 17 local changed files and found zero unassigned.
- Frontend lint, 50 test files / 165 tests, production build and bundle budgets passed. Initial route 99.5 KB gzip across 7 files, 50 lazy chunks checked.
- Ruff, Black and mypy passed. Fresh Alembic upgrade and migration parity passed against an isolated PostgreSQL 17 database at `060_pref_policy_versions`.
- 94 focused backend tests passed against that database, covering connector contracts and enterprise ingestion, Financial Horizon, and job pipeline/worker behavior. The optional serial full-suite run was stopped after the focused run finished. Full coverage and exact-head CI remain delivery checks. The three recovery findings above are from static tracing.
- The parser quality gate passed with 100 exact synthetic fixture cases across 20 institutions. Its representative cohort count is zero. Use separate sanitized evidence for a production claim.
- UI findings are from source inspection and committed screenshots. Reviewed the historical GitHub browser-test result for remote main. Fresh interactive browser and staging Lighthouse checks are outside the evidence captured here.

Only the two audit reports were added to the worktree. Branches, stash, existing code, and deployment state were left intact.
