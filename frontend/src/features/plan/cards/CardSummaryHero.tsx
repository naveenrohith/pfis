import { Disclosure } from '@/components/ui/Disclosure';
import { formatCurrency, formatDate, formatTime } from '@/lib/format';
import type { CardOverview } from '@/lib/types';
import { balanceStatusLabel } from './cardFormat';

export function CardSummaryHero({
  card,
  providerObserved,
}: {
  card: CardOverview;
  providerObserved: boolean;
}) {
  const providerOutstanding = card.provider_current_outstanding ?? card.observed_balance;
  const observedProof =
    (card.provider_current_outstanding_as_of ?? card.observed_balance_as_of) &&
    providerOutstanding != null
      ? providerObserved
        ? `Provider observed ${formatCurrency(providerOutstanding, card.currency)} on ${formatDate(card.provider_current_outstanding_as_of ?? card.observed_balance_as_of!)}${(card.provider_observed_at ?? card.observed_at) ? ` · retrieved ${formatTime(card.provider_observed_at ?? card.observed_at!)}` : ''}; the position is inside its refresh window.`
        : `Observed ${formatCurrency(providerOutstanding, card.currency)} on ${formatDate(card.provider_current_outstanding_as_of ?? card.observed_balance_as_of!)}; settled activity is rolled forward to ${card.estimated_current_as_of ? formatDate(card.estimated_current_as_of) : 'today'}.`
      : 'Import a statement or record an observed card balance before PFIS estimates current outstanding.';

  return (
    <section
      aria-label="Card summary"
      className="rounded-xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">Statement amount due</p>
          {card.total_due == null ? (
            <>
              <p className="mt-1 text-lg font-semibold">No statement yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Import a statement to see the due date, limit and coverage.
              </p>
            </>
          ) : (
            <>
              <p className="money-value mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
                {formatCurrency(card.total_due, card.currency)}
              </p>
              {card.due_date ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  Due {formatDate(card.due_date)}
                </p>
              ) : null}
            </>
          )}
          <div
            className="mt-5 border-t border-border pt-4"
            aria-live="polite"
            aria-label="Estimated current card position"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="text-sm text-muted-foreground">
                  {providerObserved
                    ? 'Current outstanding · provider observed'
                    : 'Current outstanding · estimate'}
                </p>
                <p className="mt-0.5 text-sm font-medium">{balanceStatusLabel(card)}</p>
              </div>
              <p className="money-value text-xl font-semibold tracking-tight">
                {providerOutstanding == null && card.estimated_current_balance == null
                  ? 'Unavailable'
                  : formatCurrency(
                      providerOutstanding ?? card.estimated_current_balance!,
                      card.currency,
                    )}
              </p>
            </div>
            {card.coverage_status === 'overdue' || card.coverage_complete === false ? (
              <p className="mt-2 text-sm text-warning">
                {card.coverage_status === 'overdue'
                  ? 'Provider refresh overdue. This balance may be out of date.'
                  : 'Incomplete provider history. Verify this balance before relying on it.'}
              </p>
            ) : null}
            <Disclosure summary="Show position evidence" className="mt-2">
              <div className="space-y-4">
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
                  {observedProof}
                  {(card.pending_increase ?? 0) > 0 || (card.pending_decrease ?? 0) > 0
                    ? ` Pending activity of ${formatCurrency((card.pending_increase ?? 0) + (card.pending_decrease ?? 0), card.currency)} is shown separately.`
                    : ''}
                </p>
                <div className="space-y-4">
                  {card.billed_total_due != null ? (
                    <dl
                      className="grid grid-cols-1 gap-3 sm:grid-cols-3"
                      aria-label="Current outstanding proof"
                    >
                      <div>
                        <dt className="text-xs text-muted-foreground">Billed at statement</dt>
                        <dd className="mt-1 text-sm font-semibold">
                          {formatCurrency(card.billed_total_due, card.currency)}
                          {card.billed_total_due_as_of
                            ? ` · ${formatDate(card.billed_total_due_as_of)}`
                            : ''}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Paid since statement</dt>
                        <dd className="mt-1 text-sm font-semibold">
                          {card.paid_since_statement == null
                            ? '—'
                            : formatCurrency(card.paid_since_statement, card.currency)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Net unbilled activity</dt>
                        <dd className="mt-1 text-sm font-semibold">
                          {card.unbilled_activity == null
                            ? '—'
                            : formatCurrency(card.unbilled_activity, card.currency)}
                        </dd>
                      </div>
                    </dl>
                  ) : null}
                  {card.provider_current_outstanding != null ? (
                    <dl
                      className="grid grid-cols-2 gap-3 sm:grid-cols-4"
                      aria-label="Issuer card facts"
                    >
                      <div>
                        <dt className="text-xs text-muted-foreground">Issuer outstanding</dt>
                        <dd className="mt-1 text-sm font-semibold">
                          {formatCurrency(card.provider_current_outstanding, card.currency)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Issuer pending</dt>
                        <dd className="mt-1 text-sm font-semibold">
                          {card.provider_pending_amount == null
                            ? '—'
                            : formatCurrency(card.provider_pending_amount, card.currency)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Available credit</dt>
                        <dd className="mt-1 text-sm font-semibold">
                          {card.provider_available_credit == null
                            ? '—'
                            : formatCurrency(card.provider_available_credit, card.currency)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Issuer limit</dt>
                        <dd className="mt-1 text-sm font-semibold">
                          {card.provider_credit_limit == null
                            ? '—'
                            : formatCurrency(card.provider_credit_limit, card.currency)}
                        </dd>
                      </div>
                    </dl>
                  ) : null}
                </div>
              </div>
            </Disclosure>
          </div>
        </div>
        <dl className="grid grid-cols-2 content-start gap-x-5 gap-y-4 border-t border-border pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div>
            <dt className="text-xs text-muted-foreground">Minimum due</dt>
            <dd className="money-value mt-1 text-sm font-medium">
              {card.minimum_due == null ? '—' : formatCurrency(card.minimum_due, card.currency)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Statement date</dt>
            <dd className="mt-1 text-sm font-medium">
              {card.statement_date ? formatDate(card.statement_date) : '—'}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-xs text-muted-foreground">Billing period</dt>
            <dd className="mt-1 text-sm font-medium">
              {card.period_start && card.period_end
                ? `${formatDate(card.period_start)} – ${formatDate(card.period_end)}`
                : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Utilization</dt>
            <dd className="mt-1 text-sm font-medium">
              {card.estimated_utilization_pct == null && card.statement_utilization_pct == null
                ? 'Not available'
                : `${(card.estimated_utilization_pct ?? card.statement_utilization_pct!).toFixed(1)}%`}
            </dd>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {card.estimated_utilization_pct != null ? 'Estimated' : 'At statement date'}
            </p>
          </div>
        </dl>
      </div>
    </section>
  );
}
