import { ArrowRight, RefreshCw } from 'lucide-react';
import { Money } from '@/components/system/Money';
import { Section } from '@/components/system/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Disclosure } from '@/components/ui/Disclosure';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  formatCurrency,
  formatDate,
  formatHorizonLowPointReason,
  formatHorizonStatus,
  humanizeCode,
} from '@/lib/format';
import type {
  FinancialHorizonEvent,
  FinancialHorizonResponse,
  FinancialHorizonRiskSignal,
} from '@/lib/types';
import { cn } from '@/lib/utils';

const SOURCE_LABELS: Record<FinancialHorizonEvent['source'], string> = {
  balance_position: 'Balance position',
  cash_plan: 'Cash Plan',
  commitment: 'Commitment',
  liability: 'Liability',
  card_upcoming: 'Cards',
  card_due_runway: 'Card runway',
  balance_forecast: 'Balance forecast',
};

export function NextThirtyDays({
  horizon,
  loading,
  error,
  onRetry,
}: {
  horizon?: FinancialHorizonResponse;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  const currency = horizon?.current_position.currency ?? 'INR';
  const events = horizon?.events ?? [];
  const risks = horizon?.risk_signals ?? [];
  const missingEvidence = horizon?.missing_evidence ?? [];
  const empty =
    horizon &&
    events.length === 0 &&
    risks.length === 0 &&
    missingEvidence.length === 0 &&
    !horizon.lowest_projected_point &&
    !horizon.lowest_projected_point_unavailable_reason;
  const isUrgent = (risk: FinancialHorizonRiskSignal) =>
    risk.severity === 'danger' || risk.severity === 'warning';
  const urgentRisks = risks.filter(isUrgent);
  const otherRisks = risks.filter((risk) => !isUrgent(risk));

  return (
    <Section
      id="next-30-days"
      title="What’s due next"
      description={`Next 30 days${horizon ? ` · from ${formatDate(horizon.as_of)}` : ''}`}
      action={
        horizon ? (
          <Badge variant={statusVariant(horizon.status)}>
            {formatHorizonStatus(horizon.status)}
          </Badge>
        ) : null
      }
    >
      {loading ? (
        <div className="grid gap-2" role="status" aria-label="Loading the next 30 days">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : error ? (
        <Callout
          tone="attention"
          role="alert"
          title="The Financial Horizon could not be refreshed"
          action={
            <Button type="button" size="sm" variant="outline" onClick={onRetry}>
              <RefreshCw aria-hidden="true" className="h-4 w-4" /> Retry horizon
            </Button>
          }
        >
          The rest of Today is unaffected.
        </Callout>
      ) : empty ? (
        <p className="text-sm text-muted-foreground">No dated pressure in the next 30 days</p>
      ) : horizon ? (
        <div className="space-y-2">
          {events.length ? (
            <ol className="divide-y divide-border rounded-xl border border-border bg-card px-4">
              {events.slice(0, 3).map((event) => (
                <EventRow key={event.id} event={event} currency={currency} />
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">No dated events available.</p>
          )}
          {urgentRisks.length ? (
            <ul aria-label="Needs attention" className="divide-y divide-border">
              {urgentRisks.map((risk, index) => (
                <RiskRow
                  key={`${risk.code}-${risk.source}-${index}`}
                  risk={risk}
                  currency={currency}
                />
              ))}
            </ul>
          ) : null}
          <Disclosure
            summary={
              events.length > 3
                ? `Show ${events.length - 3} more events and outlook`
                : 'View outlook'
            }
            meta={
              otherRisks.length
                ? `${otherRisks.length} note${otherRisks.length === 1 ? '' : 's'}`
                : undefined
            }
          >
            <div className="space-y-5">
              {events.length > 3 ? (
                <ol className="divide-y divide-border">
                  {events.slice(3).map((event) => (
                    <EventRow key={event.id} event={event} currency={currency} />
                  ))}
                </ol>
              ) : null}
              <div>
                <h3 className="text-sm font-semibold">Lowest projected point</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {horizon.lowest_projected_point ? (
                    <>
                      Expected balance reaches{' '}
                      <span className="font-semibold text-foreground">
                        {formatCurrency(horizon.lowest_projected_point.expected_balance, currency)}
                      </span>{' '}
                      on {formatDate(horizon.lowest_projected_point.date)}.
                    </>
                  ) : (
                    formatHorizonLowPointReason(horizon.lowest_projected_point_unavailable_reason)
                  )}
                </p>
              </div>
              {otherRisks.length ? (
                <div>
                  <h3 className="text-sm font-semibold">Other signals</h3>
                  <ul className="mt-2 divide-y divide-border">
                    {otherRisks.map((risk, index) => (
                      <RiskRow
                        key={`${risk.code}-${risk.source}-${index}`}
                        risk={risk}
                        currency={currency}
                      />
                    ))}
                  </ul>
                </div>
              ) : null}
              {missingEvidence.length ? (
                <div>
                  <h3 className="text-sm font-semibold">What would sharpen this</h3>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {missingEvidence.map((item) => (
                      <li key={item}>{humanizeCode(item)}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </Disclosure>
        </div>
      ) : null}
    </Section>
  );
}

function EventRow({ event, currency }: { event: FinancialHorizonEvent; currency: string }) {
  return (
    <li className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-x-3 py-3">
      <time dateTime={event.date} className="text-sm tabular-nums text-muted-foreground">
        {formatDate(event.date)}
      </time>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{event.label}</p>
        <p className="text-xs text-muted-foreground">
          {SOURCE_LABELS[event.source]} · {event.status}
        </p>
      </div>
      {event.amount == null ? null : (
        <Money
          value={event.direction === 'out' ? -event.amount : event.amount}
          currency={currency}
          size="sm"
          signed={event.direction === 'in' || event.direction === 'out'}
          tone={
            event.direction === 'out'
              ? 'negative'
              : event.direction === 'in'
                ? 'positive'
                : 'default'
          }
        />
      )}
    </li>
  );
}

function RiskRow({ risk, currency }: { risk: FinancialHorizonRiskSignal; currency: string }) {
  const recovery = riskRecoveryLink(risk);
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span
          aria-hidden="true"
          className={cn(
            'inline-block h-2 w-2 shrink-0 rounded-full',
            risk.severity === 'danger'
              ? 'bg-danger'
              : risk.severity === 'warning'
                ? 'bg-warning'
                : 'bg-info',
          )}
        />
        <span className="sr-only">{risk.severity}:</span>
        <p className="text-sm font-medium">{risk.label}</p>
        {risk.date ? (
          <time dateTime={risk.date} className="text-xs text-muted-foreground">
            {formatDate(risk.date)}
          </time>
        ) : null}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {risk.detail}
        {risk.amount == null ? '' : ` · ${formatCurrency(risk.amount, currency)}`}
      </p>
      <a
        href={recovery.href}
        className="focus-ring mt-1 inline-flex items-center rounded text-sm font-medium text-primary"
      >
        {recovery.label} <ArrowRight aria-hidden="true" className="ml-1 h-4 w-4" />
      </a>
    </li>
  );
}

function statusVariant(status: FinancialHorizonResponse['status']) {
  if (status === 'healthy') return 'success';
  if (status === 'deficit') return 'danger';
  if (status === 'attention' || status === 'stale') return 'warning';
  return 'outline';
}

function riskRecoveryLink(risk: FinancialHorizonRiskSignal) {
  const text = `${risk.source} ${risk.code}`.toLowerCase();
  if (text.includes('card')) return { href: '#cards', label: 'Review cards' };
  if (text.includes('plan') || text.includes('cash') || text.includes('forecast')) {
    return { href: '#cash-plan', label: 'Review plan' };
  }
  return { href: '#inbox', label: 'Review data' };
}
