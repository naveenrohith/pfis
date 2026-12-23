import { CreditCard } from 'lucide-react';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatCurrency, formatDate } from '@/lib/format';
import type { CardDueRunway } from '@/lib/types';

function dueRunwayStatusLabel(status: CardDueRunway['status']): string {
  switch (status) {
    case 'covered':
      return 'Conservative path covers total due';
    case 'at_risk':
      return 'Funding path needs attention';
    case 'needs_statement':
      return 'Statement due is missing';
    case 'needs_payment_account':
      return 'Choose a funding account';
    case 'needs_funding_anchor':
      return 'Confirm the funding account balance';
    case 'due_passed':
      return 'Due date has passed';
    default:
      return 'Runway needs review';
  }
}

function DueRunwayBadge({ status }: { status: CardDueRunway['status'] }) {
  const className =
    status === 'covered'
      ? 'border-success/40 text-success'
      : status === 'at_risk' || status === 'due_passed'
        ? 'border-warning/40 text-warning'
        : 'border-border text-muted-foreground';
  return (
    <span
      className={`inline-flex min-h-7 items-center rounded-full border px-2.5 text-xs font-medium ${className}`}
    >
      {dueRunwayStatusLabel(status)}
    </span>
  );
}

function runwayMoney(value: number | null, currency: string): string {
  return value == null ? '—' : formatCurrency(value, currency);
}

export function CardDueRunwayPanel({
  runway,
  isLoading,
}: {
  runway?: CardDueRunway;
  isLoading: boolean;
}) {
  if (!runway && !isLoading) return null;
  if (!runway) {
    return (
      <section
        className="rounded-xl border border-border bg-card p-5 sm:p-6"
        aria-labelledby="card-due-runway"
      >
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-muted text-muted-foreground">
            <CreditCard className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 id="card-due-runway" className="text-lg font-semibold">
              Checking the funding path…
            </h2>
          </div>
        </div>
        <Skeleton className="mt-5 h-20" role="status" aria-label="Loading payment runway" />
      </section>
    );
  }

  const isReady = runway.status === 'covered' || runway.status === 'at_risk';
  const dueLabel = runway.due_date
    ? runway.days_until_due === 0
      ? 'Due today'
      : runway.days_until_due != null && runway.days_until_due > 0
        ? `Due in ${runway.days_until_due} days`
        : `Due ${formatDate(runway.due_date)}`
    : 'No due date';

  return (
    <section
      className="rounded-xl border border-border bg-card p-5 sm:p-6"
      aria-labelledby="card-due-runway"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
            <CreditCard className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 id="card-due-runway" className="text-lg font-semibold tracking-tight">
              Fund the issuer due from a known bank path
            </h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
              PFIS compares the statement total due with the selected funding account’s conservative
              forecast. It does not schedule, send, or confirm a bank payment.
            </p>
          </div>
        </div>
        <DueRunwayBadge status={runway.status} />
      </div>

      <div className="mt-5 grid gap-3 border-y border-border py-4 sm:grid-cols-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Issuer total due</p>
          <p className="money-value mt-1 text-2xl font-semibold">
            {runwayMoney(runway.total_due, runway.currency)}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {runway.minimum_due == null
              ? 'Minimum due unavailable'
              : `Minimum due ${formatCurrency(runway.minimum_due, runway.currency)}`}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">Payment timing</p>
          <p className="mt-1 text-base font-semibold">{dueLabel}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {runway.due_date ? formatDate(runway.due_date) : 'Import an issuer statement'}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">Funding account</p>
          <p className="mt-1 truncate text-base font-semibold">
            {runway.funding_account_label ?? 'Not selected'}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {runway.funding_balance_basis
              ? `${runway.funding_balance_basis} balance · ${Math.round(runway.confidence * 100)}% confidence`
              : 'Explicit account selection required'}
          </p>
        </div>
      </div>

      {isReady ? (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border p-3">
              <p className="text-xs font-medium text-muted-foreground">Cash before due</p>
              <p className="money-value mt-1 text-lg font-semibold">
                {runwayMoney(runway.funding_balance_before_due_low, runway.currency)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">lower forecast band</p>
            </div>
            <div className="rounded-lg border border-border p-3">
              <p className="text-xs font-medium text-muted-foreground">After total due</p>
              <p className="money-value mt-1 text-lg font-semibold">
                {runwayMoney(runway.expected_balance_after_total_due, runway.currency)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">expected funding balance</p>
            </div>
            <div className="rounded-lg border border-border p-3">
              <p className="text-xs font-medium text-muted-foreground">Conservative gap</p>
              <p
                className={`money-value mt-1 text-lg font-semibold ${runway.lower_band_cash_gap ? 'text-warning' : 'text-success'}`}
              >
                {runway.lower_band_cash_gap
                  ? formatCurrency(runway.lower_band_cash_gap, runway.currency)
                  : 'None'}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">against total due</p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            The lower-band figure is deliberately conservative. A covered result means the forecast
            stays above the full billed amount; it is not a live available-balance or
            payment-success signal.
          </p>
        </>
      ) : (
        <div className="mt-4 rounded-lg border border-border p-4 text-sm leading-6 text-muted-foreground">
          <p className="font-medium text-foreground">{dueRunwayStatusLabel(runway.status)}</p>
          <p className="mt-1">
            {runway.status === 'needs_statement'
              ? 'Import or confirm the latest issuer statement to establish total due and due date.'
              : runway.status === 'needs_payment_account'
                ? 'Select the bank account that will fund this card. PFIS will not infer one from unrelated balances.'
                : runway.status === 'needs_funding_anchor'
                  ? 'Record an observed balance or refresh the selected funding account before relying on this runway.'
                  : runway.status === 'due_passed'
                    ? 'The date has passed. Confirm settlement separately; PFIS does not assume that a planned payment succeeded.'
                    : 'The evidence is incomplete or stale, so PFIS is keeping affordability fail-closed.'}
          </p>
        </div>
      )}

      {runway.evidence.length ? (
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          Evidence: {runway.evidence.map((item) => `${item.label} ${item.value}`).join(' · ')}
        </p>
      ) : null}
    </section>
  );
}
