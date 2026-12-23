import { CheckCircle2, Clock3, Landmark } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Input';
import { formatCurrency } from '@/lib/format';
import type { CardOverview, CardStatementLine } from '@/lib/types';
import { CardDailyPathPanel } from '../CardDailyPathPanel';
import { CardUtilizationHistoryPanel } from '../CardUtilizationHistoryPanel';
import { BalancePathPanel } from '../FinancialPositionSection';
import { CardCalendarPanel, type CardCalendarControls } from './CardCalendar';
import { CardDisputeTracker, type CardDisputeControls } from './CardDisputeTracker';
import { EmiEvidenceRow, StatementAmount } from './CardEvidenceRows';
import { CardStatementProjectionPanel } from './CardStatementProjectionPanel';
import type { CardWorkspace } from './useCardWorkspace';

export function CardEvidenceView({
  card,
  statementLines,
  balanceForecast,
  utilizationHistory,
  preferenceDraft,
  setPreferenceDraft,
  savePreferences,
  calendar,
  disputeTracker,
}: {
  card: CardOverview;
  statementLines: CardStatementLine[];
  calendar: CardCalendarControls;
  disputeTracker: CardDisputeControls;
} & Pick<
  CardWorkspace,
  | 'balanceForecast'
  | 'utilizationHistory'
  | 'preferenceDraft'
  | 'setPreferenceDraft'
  | 'savePreferences'
>) {
  const coverageTotal = Object.values(card.coverage).reduce((total, count) => total + count, 0);
  const settledCount = card.coverage.matched + card.coverage.newly_imported;
  const utilization =
    card.statement_utilization_pct == null
      ? null
      : Math.min(Math.max(card.statement_utilization_pct, 0), 100);
  const utilizationNeedsAttention =
    card.statement_utilization_pct != null &&
    card.utilization_target_pct != null &&
    card.statement_utilization_pct > card.utilization_target_pct;

  return (
    <>
      <div className="space-y-6">
        <BalancePathPanel forecast={balanceForecast.data} isLoading={balanceForecast.isLoading} />

        <CardStatementProjectionPanel
          projection={card.next_statement_projection}
          currency={card.currency}
          targetPct={card.utilization_target_pct}
        />

        <CardDailyPathPanel
          projection={card.next_statement_projection}
          currency={card.currency}
          targetPct={card.utilization_target_pct}
          creditLimit={card.credit_limit}
        />

        <CardUtilizationHistoryPanel
          history={utilizationHistory.data}
          currency={card.currency}
          isLoading={utilizationHistory.isLoading}
          error={utilizationHistory.error}
        />

        <section className="rounded-xl bg-card p-5 sm:p-6" aria-labelledby="statement-anatomy">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">Issuer calculation</p>
              <h2 id="statement-anatomy" className="mt-1 text-xl font-semibold tracking-tight">
                How this statement arrived at the due
              </h2>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              Values retain the statement-date provenance.
            </p>
          </div>
          <div
            className="mt-5 grid sm:grid-cols-5"
            aria-label="Previous dues minus payments and credits plus purchases and debits plus finance charges equals total amount due"
          >
            <StatementAmount
              label="Previous dues"
              value={card.previous_due}
              currency={card.currency}
            />
            <StatementAmount
              label="Payments / credits"
              value={card.payments_credits}
              currency={card.currency}
              operator="minus"
            />
            <StatementAmount
              label="Purchases / debits"
              value={card.purchases_debits}
              currency={card.currency}
              operator="plus"
            />
            <StatementAmount
              label="Finance charges"
              value={card.finance_charges}
              currency={card.currency}
              operator="plus"
            />
            <StatementAmount
              label="Total due"
              value={card.total_due}
              currency={card.currency}
              operator="equals"
            />
          </div>
        </section>

        {(card.emi_plans ?? []).length ? (
          <section className="rounded-xl bg-card p-5 sm:p-6" aria-labelledby="emi-anatomy">
            <div className="flex items-start gap-3">
              <span className="bg-intelligence/12 grid h-10 w-10 shrink-0 place-items-center rounded-lg text-intelligence">
                <Landmark className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-semibold text-muted-foreground">EMI evidence</p>
                <h2 id="emi-anatomy" className="mt-1 text-xl font-semibold tracking-tight">
                  Principal, interest, tax and fees—separated
                </h2>
                <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
                  PFIS groups issuer loan references across statements. It shows only observed
                  components and does not invent a tenure, annual rate, or remaining schedule.
                </p>
              </div>
            </div>
            <div className="mt-5">
              {(card.emi_plans ?? []).map((plan) => (
                <EmiEvidenceRow
                  key={plan.issuer_plan_reference}
                  plan={plan}
                  currency={card.currency}
                />
              ))}
            </div>
          </section>
        ) : null}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(19rem,0.65fr)]">
          <section className="rounded-xl bg-card p-5 sm:p-6" aria-labelledby="statement-coverage">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-muted-foreground">Reconciliation</p>
                <h2 id="statement-coverage" className="mt-1 text-lg font-semibold tracking-tight">
                  {settledCount} of {coverageTotal} lines settled
                </h2>
              </div>
              <span
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${
                  card.coverage.needs_review
                    ? 'bg-warning/12 text-warning'
                    : 'bg-success/12 text-success'
                }`}
              >
                {card.coverage.needs_review ? (
                  <Clock3 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['Matched', card.coverage.matched],
                ['Imported', card.coverage.newly_imported],
                ['Needs review', card.coverage.needs_review],
                ['Ignored', card.coverage.ignored_by_rule],
              ].map(([label, count]) => (
                <div key={label} className="rounded-lg bg-muted/55 p-3">
                  <p className="money-value text-lg font-semibold">{count}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              Review items do not create duplicate spending. They stay outside the ledger until
              their evidence is resolved.
            </p>
          </section>

          <section className="rounded-xl bg-card p-5 sm:p-6" aria-labelledby="limit-snapshot">
            <p className="text-xs font-semibold text-muted-foreground">STATEMENT-Date limits</p>
            <h2 id="limit-snapshot" className="mt-1 text-lg font-semibold tracking-tight">
              {card.statement_utilization_pct == null
                ? 'Utilisation unavailable'
                : `${card.statement_utilization_pct.toFixed(1)}% utilised`}
            </h2>
            {utilization != null ? (
              <div
                className="mt-5 h-2 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-label="Statement utilization"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(utilization)}
              >
                <div
                  className={`h-full rounded-full ${
                    utilizationNeedsAttention ? 'bg-warning' : 'bg-intelligence'
                  }`}
                  style={{ width: `${utilization}%` }}
                />
              </div>
            ) : null}
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted-foreground">Total credit limit</dt>
                <dd className="money-value font-semibold">
                  {card.credit_limit == null
                    ? '—'
                    : formatCurrency(card.credit_limit, card.currency)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted-foreground">Available credit</dt>
                <dd className="money-value font-semibold">
                  {card.available_credit_limit == null
                    ? '—'
                    : formatCurrency(card.available_credit_limit, card.currency)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted-foreground">Available cash</dt>
                <dd className="money-value font-semibold">
                  {card.available_cash_limit == null
                    ? '—'
                    : formatCurrency(card.available_cash_limit, card.currency)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted-foreground">Estimated utilisation</dt>
                <dd className="money-value font-semibold">
                  {card.estimated_utilization_pct == null
                    ? '—'
                    : `${card.estimated_utilization_pct.toFixed(1)}%`}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              Limits are not live and remain labelled by the statement date. Estimated utilisation
              uses the settled position and may differ from issuer holds or blocked EMI limit.
            </p>
            <details className="mt-4 border-t border-border/65 pt-4">
              <summary className="focus-ring cursor-pointer rounded text-sm font-semibold">
                Set a utilization and reward rule
              </summary>
              <form
                className="mt-4 space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  savePreferences.mutate();
                }}
              >
                <div className="space-y-1.5">
                  <Label htmlFor="utilization-target">Utilization threshold (%)</Label>
                  <Input
                    id="utilization-target"
                    type="number"
                    min="0.01"
                    max="100"
                    step="0.01"
                    placeholder={String(card.utilization_target_pct ?? 30)}
                    value={preferenceDraft.utilization_target_pct}
                    onChange={(event) =>
                      setPreferenceDraft((current) => ({
                        ...current,
                        utilization_target_pct: event.target.value,
                      }))
                    }
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem]">
                  <div className="space-y-1.5">
                    <Label htmlFor="reward-label">Explicit reward rule</Label>
                    <Input
                      id="reward-label"
                      placeholder="Dining"
                      value={preferenceDraft.reward_label}
                      onChange={(event) =>
                        setPreferenceDraft((current) => ({
                          ...current,
                          reward_label: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reward-rate">Rate (%)</Label>
                    <Input
                      id="reward-rate"
                      type="number"
                      min="0"
                      step="0.01"
                      value={preferenceDraft.reward_rate}
                      onChange={(event) =>
                        setPreferenceDraft((current) => ({
                          ...current,
                          reward_rate: event.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={savePreferences.isPending}
                >
                  Save card guardrails
                </Button>
              </form>
            </details>
          </section>
        </div>
      </div>

      <div className="space-y-6">
        <div className="grid gap-6 xl:grid-cols-2">
          <CardCalendarPanel card={card} {...calendar} />

          <CardDisputeTracker card={card} statementLines={statementLines} {...disputeTracker} />
        </div>
      </div>
    </>
  );
}
