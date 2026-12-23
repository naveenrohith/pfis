import { CalendarDays } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/format';
import type { CardStatementProjection } from '@/lib/types';

const projectionStatusCopy: Record<
  Exclude<CardStatementProjection['status'], 'available'>,
  { title: string; detail: string }
> = {
  needs_recent_statement: {
    title: 'A current statement cycle is needed',
    detail: 'Import the latest statement before PFIS projects the next closing balance.',
  },
  needs_current_position: {
    title: 'Confirm the current balance',
    detail: 'Record an observed balance or use a fresh provider observation before forecasting.',
  },
  needs_credit_limit: {
    title: 'The credit limit is missing',
    detail: 'PFIS cannot calculate projected utilisation without issuer limit evidence.',
  },
  needs_activity: {
    title: 'More cycle activity is needed',
    detail: 'PFIS waits for at least three settled non-payment events before extrapolating.',
  },
};

const projectionActionCopy: Record<CardStatementProjection['next_state'], string> = {
  monitor_cycle: 'Keep monitoring this billing cycle.',
  reduce_spend_or_pay: 'Reduce new spend or plan a payment before the statement closes.',
  prepare_statement_payment: 'Prepare for the projected statement amount.',
  review_evidence: 'Review or refresh the missing evidence.',
};

const projectionTargetStatusCopy: Record<
  CardStatementProjection['target_status'],
  { label: string; tone: string }
> = {
  under_target: { label: 'Under target', tone: 'text-success' },
  at_risk: { label: 'At risk', tone: 'text-warning' },
  over_target: { label: 'Over target', tone: 'text-danger' },
  unavailable: { label: 'Target not set', tone: 'text-muted-foreground' },
};

export function CardStatementProjectionPanel({
  projection,
  currency,
  targetPct,
  compact = false,
}: {
  projection: CardStatementProjection;
  currency: string;
  targetPct?: number | null;
  compact?: boolean;
}) {
  if (projection.status !== 'available') {
    const copy = projectionStatusCopy[projection.status];
    return (
      <section
        className="rounded-xl border border-border/70 bg-card p-5 sm:p-6"
        aria-labelledby="next-statement-forecast"
      >
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold text-muted-foreground">Next statement forecast</p>
            <h2 id="next-statement-forecast" className="mt-1 text-lg font-semibold">
              {copy.title}
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{copy.detail}</p>
          </div>
        </div>
      </section>
    );
  }

  const targetCopy = projectionTargetStatusCopy[projection.target_status];
  const targetLabel =
    targetPct == null ? 'your utilization target' : `${targetPct.toFixed(1)}% target`;
  const targetRunwayDetail =
    projection.target_status === 'under_target'
      ? `${formatCurrency(projection.target_headroom_amount ?? 0, currency)} projected headroom at close against your ${targetLabel}.`
      : projection.target_status === 'at_risk'
        ? `The uncertainty range crosses your ${targetLabel}; ${formatCurrency(projection.target_headroom_amount ?? 0, currency)} central headroom remains.`
        : projection.target_status === 'over_target'
          ? `Projected ${formatCurrency(projection.target_excess_amount ?? 0, currency)} above your ${targetLabel} at close.`
          : 'Set a utilization target to see statement-close headroom.';
  const targetBreachDetail =
    projection.target_breach_date != null
      ? projection.target_breach_days === 0
        ? 'The central path is already at or above this target today.'
        : `The central path reaches this target in ${projection.target_breach_days} day${projection.target_breach_days === 1 ? '' : 's'} · ${formatDate(projection.target_breach_date)}.`
      : projection.target_status === 'at_risk'
        ? 'The central path stays below target, but the upper uncertainty band crosses it before close.'
        : 'The central path does not cross this target before the projected close.';

  if (compact) {
    return (
      <section
        className="border-y border-intelligence/25 py-5"
        aria-labelledby="next-statement-forecast"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">Next statement forecast</p>
            <h2
              id="next-statement-forecast"
              className="money-value mt-1 text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              {projection.projected_balance == null
                ? 'Projection unavailable'
                : formatCurrency(projection.projected_balance, currency)}
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Estimated close{' '}
              {projection.projected_statement_date
                ? formatDate(projection.projected_statement_date)
                : 'for the next statement'}
              . Pace-based estimate, not an issuer amount.
            </p>
          </div>
          <span className={`text-sm font-semibold ${targetCopy.tone}`}>{targetCopy.label}</span>
        </div>
        <dl className="mt-4 grid gap-3 border-t border-border/65 pt-4 sm:grid-cols-3 sm:divide-x sm:divide-border/65">
          <div className="sm:pr-4">
            <dt className="text-xs font-semibold text-muted-foreground">Estimated range</dt>
            <dd className="money-value mt-1 text-sm font-semibold">
              {projection.range_low == null || projection.range_high == null
                ? 'Unavailable'
                : `${formatCurrency(projection.range_low, currency)}–${formatCurrency(projection.range_high, currency)}`}
            </dd>
          </div>
          <div className="sm:px-4">
            <dt className="text-xs font-semibold text-muted-foreground">Projected utilization</dt>
            <dd className="money-value mt-1 text-sm font-semibold">
              {projection.projected_utilization_pct == null
                ? 'Unavailable'
                : `${projection.projected_utilization_pct.toFixed(1)}%`}
            </dd>
          </div>
          <div className="sm:pl-4">
            <dt className="text-xs font-semibold text-muted-foreground">Confidence</dt>
            <dd className="money-value mt-1 text-sm font-semibold">
              {Math.round(projection.confidence * 100)}%
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-sm font-semibold leading-6">
          {projectionActionCopy[projection.next_state]}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Calibration, dated events, and the day-by-day path are in Evidence.
        </p>
      </section>
    );
  }

  return (
    <section
      className="rounded-xl border border-intelligence/20 bg-intelligence/5 p-5 sm:p-6"
      aria-labelledby="next-statement-forecast"
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.55fr)] lg:items-start">
        <div>
          <p className="text-xs font-semibold text-muted-foreground">Next statement forecast</p>
          <h2 id="next-statement-forecast" className="mt-1 text-xl font-semibold tracking-tight">
            {projection.projected_balance == null
              ? 'Projection unavailable'
              : formatCurrency(projection.projected_balance, currency)}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Estimated closing balance for{' '}
            {projection.projected_statement_date
              ? formatDate(projection.projected_statement_date)
              : 'the next statement'}
            . This is a pace-based estimate, not an issuer amount.
          </p>
          <p
            className="mt-2 text-xs leading-5 text-muted-foreground"
            aria-label="Forecast calibration"
          >
            {projection.calibration === 'historical_blend'
              ? `Calibrated against ${projection.historical_sample_count} prior settled card cycles.`
              : 'Uses current-cycle settled activity only.'}
            {projection.known_future_payment_total > 0
              ? ` Includes a ${formatCurrency(projection.known_future_payment_total, currency)} planned payment before close.`
              : ''}
            {projection.known_future_charge_total > 0
              ? ` Includes ${formatCurrency(projection.known_future_charge_total, currency)} of scheduled card charges.`
              : ''}
            {projection.known_future_recurring_charge_total > 0
              ? ` Includes ${formatCurrency(projection.known_future_recurring_charge_total, currency)} from ${projection.recurring_charge_candidates.length} recurring charge candidate${projection.recurring_charge_candidates.length === 1 ? '' : 's'}.`
              : ''}
          </p>
          {projection.potential_pending_refund_total > 0 ? (
            <p
              className="mt-2 text-xs leading-5 text-muted-foreground"
              aria-label="Pending refund projection"
            >
              Pending refund evidence may lower the range by up to{' '}
              {formatCurrency(projection.potential_pending_refund_total, currency)}. The central
              estimate excludes it until settlement is observed.
            </p>
          ) : null}
          {projection.recurring_charge_candidates.length > 0 ? (
            <section
              className="mt-4 rounded-lg border border-border/65 bg-card/65 p-3"
              aria-label="Recurring charge candidates"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-xs font-semibold text-muted-foreground">
                  Predictable card charges
                </p>
                <p className="text-xs font-semibold text-muted-foreground">Estimate only</p>
              </div>
              <ul className="mt-2 space-y-2">
                {projection.recurring_charge_candidates.slice(0, 4).map((candidate) => (
                  <li
                    key={`${candidate.merchant}-${candidate.expected_date}`}
                    className="flex items-start justify-between gap-3 text-sm"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{candidate.merchant}</span>
                      <span className="block text-xs text-muted-foreground">
                        {candidate.expected_date_low !== candidate.expected_date_high
                          ? `Expected ${formatDate(candidate.expected_date_low)}–${formatDate(candidate.expected_date_high)}`
                          : `Expected ${formatDate(candidate.expected_date)}`}{' '}
                        · {candidate.cadence ?? 'recurring'} ·{' '}
                        {Math.round(candidate.confidence * 100)}% confidence
                      </span>
                    </span>
                    <span className="money-value shrink-0 font-semibold">
                      {candidate.expected_amount_low !== candidate.expected_amount ||
                      candidate.expected_amount_high !== candidate.expected_amount
                        ? `${formatCurrency(candidate.expected_amount_low, currency)}–${formatCurrency(candidate.expected_amount_high, currency)}`
                        : formatCurrency(candidate.expected_amount, currency)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                PFIS found these merchant cadences in settled card history. They can shift the
                projection. When the history moves in amount, the displayed band widens the
                estimate. When the history moves in timing, the displayed date window keeps the
                central path unchanged; these are not issuer-confirmed charges or payment
                instructions.
              </p>
            </section>
          ) : null}
          <dl className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-card/80 p-3">
              <dt className="text-xs font-semibold text-muted-foreground">Uncertainty range</dt>
              <dd className="money-value mt-1 text-sm font-semibold">
                {projection.range_low == null || projection.range_high == null
                  ? 'Unavailable'
                  : `${formatCurrency(projection.range_low, currency)} - ${formatCurrency(projection.range_high, currency)}`}
              </dd>
            </div>
            <div className="rounded-lg bg-card/80 p-3">
              <dt className="text-xs font-semibold text-muted-foreground">Projected utilisation</dt>
              <dd className="money-value mt-1 text-sm font-semibold">
                {projection.projected_utilization_pct == null
                  ? 'Unavailable'
                  : `${projection.projected_utilization_pct.toFixed(1)}%`}
              </dd>
            </div>
            <div className="rounded-lg bg-card/80 p-3">
              <dt className="text-xs font-semibold text-muted-foreground">Confidence</dt>
              <dd className="money-value mt-1 text-sm font-semibold">
                {Math.round(projection.confidence * 100)}%
              </dd>
            </div>
          </dl>
          <div
            className="mt-4 rounded-lg border border-border/65 bg-card/65 p-3"
            aria-label="Utilization target runway"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs font-semibold text-muted-foreground">
                Utilization target runway
              </p>
              <p className={`text-xs font-semibold ${targetCopy.tone}`}>{targetCopy.label}</p>
            </div>
            <p className="mt-1 text-sm font-semibold leading-6">{targetRunwayDetail}</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">{targetBreachDetail}</p>
          </div>
        </div>
        <aside className="rounded-lg bg-card/85 p-4" aria-label="Forecast evidence and next action">
          <p className="text-xs font-semibold text-muted-foreground">Recommended next state</p>
          <p className="mt-2 text-sm font-semibold leading-6">
            {projectionActionCopy[projection.next_state]}
          </p>
          <dl className="mt-4 space-y-3 border-t border-border/65 pt-4">
            {projection.evidence.map((item) => (
              <div key={item.label}>
                <dt className="text-xs font-semibold text-muted-foreground">{item.label}</dt>
                <dd className="mt-0.5 text-sm font-semibold">{item.value}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </section>
  );
}
