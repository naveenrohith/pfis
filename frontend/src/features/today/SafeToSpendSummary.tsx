import { ArrowRight } from 'lucide-react';
import { Money } from '@/components/system/Money';
import { Section } from '@/components/system/PageHeader';
import { SettlementLine } from '@/components/system/SettlementLine';
import { KeyValueList } from '@/components/system/Stat';
import { Button } from '@/components/ui/Button';
import { Disclosure } from '@/components/ui/Disclosure';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatCurrency, formatDate } from '@/lib/format';
import type { CashPlan } from '@/lib/types';

const MISSING_ACTION: Record<NonNullable<CashPlan['readiness']>, string> = {
  ready: '',
  needs_verified_balance: 'Record an observed bank balance',
  needs_fresh_balance: 'Refresh the observed bank balance',
  needs_next_income: 'Confirm the next income date',
  needs_position_review: 'Review current bank activity',
};

/**
 * Today's Settlement Line: bank position − commitments − reserves = safe to spend.
 * When evidence is missing it names the one input to fix instead of guessing.
 */
export function SafeToSpendSummary({
  plan,
  loading,
  unavailable,
  reviewAction,
  onOpenPlan,
}: {
  plan?: CashPlan;
  loading: boolean;
  unavailable: boolean;
  /** Primary "Review Safe to spend" action, rendered only when the page has no other primary. */
  reviewAction?: React.ReactNode;
  onOpenPlan: () => void;
}) {
  const readyPlan =
    !unavailable && plan?.readiness === 'ready' && plan.flexible_money != null ? plan : null;
  const position = plan?.planning_balance ?? plan?.estimated_balance ?? plan?.verified_balance;
  const positionAsOf =
    plan?.planning_balance_as_of ?? plan?.estimated_balance_as_of ?? plan?.balance_as_of;
  const estimated = plan?.balance_basis === 'estimated';
  const positionLabel = estimated ? 'Estimated bank position' : 'Observed bank position';

  return (
    <Section
      id="safe-to-spend-summary"
      title="Safe to spend"
      action={
        readyPlan ? (
          <Button variant="link" size="sm" className="px-0" onClick={onOpenPlan}>
            Details <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Button>
        ) : null
      }
    >
      {loading ? (
        <div role="status" aria-label="Checking planning inputs" className="space-y-3">
          <Skeleton className="h-28" />
        </div>
      ) : readyPlan ? (
        <>
          <SettlementLine
            compact
            currency={readyPlan.currency}
            aria-label="Safe to spend calculation"
            terms={[
              {
                key: 'position',
                label: estimated ? 'Bank (est.)' : 'Bank',
                value: position,
                provenance: estimated ? 'estimated' : 'verified',
                detail: positionAsOf
                  ? `${positionLabel} as of ${formatDate(positionAsOf)}.`
                  : positionLabel,
              },
              {
                key: 'commitments',
                label: 'Commitments',
                operator: '−',
                value: readyPlan.commitment_total,
              },
              {
                key: 'reserves',
                label: 'Reserves',
                operator: '−',
                value: readyPlan.approved_reserve_total,
              },
            ]}
            result={{
              key: 'flexible',
              label: `Flexible until ${formatDate(readyPlan.next_income_date)}`,
              value: readyPlan.flexible_money,
              tone: (readyPlan.flexible_money ?? 0) < 0 ? 'negative' : 'positive',
            }}
          />
          <p className="sr-only">Ready for planning</p>
          <CalculationDetails plan={plan!} ready />
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-card p-5">
          <p className="text-lg font-semibold">
            {unavailable
              ? 'Safe to spend is unavailable'
              : plan
                ? MISSING_ACTION[plan.readiness] || 'Review calculation inputs'
                : 'Set up a bank position'}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {unavailable
              ? 'Planning inputs could not be refreshed, so no amount is shown.'
              : 'Not calculated until the required evidence is ready.'}
          </p>
          {reviewAction ? <div className="mt-4">{reviewAction}</div> : null}
          {plan && !unavailable ? <CalculationDetails plan={plan} ready={false} /> : null}
        </div>
      )}
      {!loading && readyPlan === null && position != null && !unavailable ? (
        <p className="text-sm text-muted-foreground">
          {positionLabel}: <Money value={position} currency={plan?.currency} size="sm" />
        </p>
      ) : null}
    </Section>
  );
}

function CalculationDetails({ plan, ready }: { plan: CashPlan; ready: boolean }) {
  const position = plan.planning_balance ?? plan.estimated_balance ?? plan.verified_balance;
  return (
    <Disclosure summary="Show calculation details" className="mt-2">
      <KeyValueList
        aria-label="Safe to spend inputs"
        items={[
          {
            key: 'position',
            label: plan.balance_basis === 'estimated' ? 'Estimated position' : 'Observed position',
            value: position == null ? 'Not recorded' : formatCurrency(position, plan.currency),
          },
          {
            key: 'obligations',
            label: 'Confirmed obligations',
            value: ready
              ? `−${formatCurrency(plan.commitment_total, plan.currency)}`
              : 'Not calculated',
          },
          {
            key: 'reserves',
            label: 'Approved reserves',
            value: ready
              ? `−${formatCurrency(plan.approved_reserve_total, plan.currency)}`
              : 'Not calculated',
          },
          ...(ready && plan.flexible_money != null
            ? [
                {
                  key: 'flexible',
                  label: 'Flexible money',
                  value: formatCurrency(plan.flexible_money, plan.currency),
                },
              ]
            : []),
          {
            key: 'income',
            label: 'Next confirmed income',
            value: plan.next_income_date ? formatDate(plan.next_income_date) : 'Not confirmed',
          },
        ]}
      />
      {plan.assumptions.length ? (
        <ul className="mt-3 list-disc space-y-1 pl-4 text-sm text-muted-foreground">
          {plan.assumptions.map((assumption) => (
            <li key={assumption}>{assumption}</li>
          ))}
        </ul>
      ) : null}
    </Disclosure>
  );
}
