import { Disclosure } from '@/components/ui/Disclosure';
import { formatCurrency, formatDate } from '@/lib/format';
import type { CardEmiPlan, CardStatementLine } from '@/lib/types';
import { outcomeLabels } from './cardFormat';

export function StatementAmount({
  label,
  value,
  currency,
  operator,
}: {
  label: string;
  value?: number | null;
  currency: string;
  operator?: 'minus' | 'plus' | 'equals';
}) {
  return (
    <div className="relative min-w-0 border-b border-border py-4 sm:border-b-0 sm:border-r sm:px-4 sm:first:pl-0 sm:last:border-r-0 sm:last:pr-0">
      {operator ? (
        <span
          aria-hidden="true"
          className="absolute -left-2.5 top-1/2 hidden h-5 w-5 -translate-y-1/2 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground sm:grid"
        >
          {operator === 'minus' ? '−' : operator === 'plus' ? '+' : '='}
        </span>
      ) : null}
      <p className="text-xs font-medium leading-5 text-muted-foreground">{label}</p>
      <p className="money-value mt-1 text-base font-semibold">
        {value == null ? '—' : formatCurrency(value, currency)}
      </p>
    </div>
  );
}

export function OutcomeBadge({ outcome }: { outcome: CardStatementLine['review_outcome'] }) {
  const className =
    outcome === 'needs_review'
      ? 'border border-warning/40 text-warning'
      : outcome === 'matched'
        ? 'border border-success/40 text-success'
        : 'bg-muted text-muted-foreground';
  return (
    <span
      className={`inline-flex min-h-6 items-center rounded-full px-2 text-xs font-medium ${className}`}
    >
      {outcomeLabels[outcome]}
    </span>
  );
}

export function EmiEvidenceRow({ plan, currency }: { plan: CardEmiPlan; currency: string }) {
  return (
    <Disclosure
      className="border-t border-border py-1 first:border-t-0"
      summary={
        <span className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="truncate font-medium">{plan.merchant}</span>
              <span className="rounded-full border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {plan.status}
              </span>
            </span>
            <span className="mt-1 block text-sm font-normal text-muted-foreground">
              Issuer plan {plan.issuer_plan_reference}
              {plan.latest_installment_number
                ? ` · latest observed instalment ${plan.latest_installment_number}`
                : ' · instalment number not supplied'}
            </span>
          </span>
          <span className="text-right">
            <span className="money-value block font-semibold">
              {formatCurrency(plan.latest_installment_amount, currency)}
            </span>
            <span className="text-xs font-normal text-muted-foreground">
              latest principal + charges
            </span>
          </span>
        </span>
      }
    >
      <div className="pb-3">
        <p className="text-xs font-medium text-muted-foreground">
          Latest statement anatomy
          {plan.latest_statement_date ? ` · ${formatDate(plan.latest_statement_date)}` : ''}
        </p>
        <dl className="mt-2 grid grid-cols-2 border-y border-border sm:grid-cols-4">
          {[
            ['Principal', plan.latest_principal],
            ['Interest', plan.latest_interest],
            ['Tax on charges', plan.latest_tax],
            ['One-time fees', plan.latest_fees],
          ].map(([label, value]) => (
            <div
              key={String(label)}
              className="border-border px-3 py-3 even:border-l sm:border-l sm:first:border-l-0"
            >
              <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
              <dd className="money-value mt-1 text-sm font-semibold">
                {value == null ? '—' : formatCurrency(Number(value), currency)}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          <span>
            Conversion{' '}
            <strong className="text-foreground">
              {plan.original_amount == null
                ? 'unknown'
                : formatCurrency(plan.original_amount, currency)}
            </strong>
          </span>
          <span>
            Cumulative interest seen{' '}
            <strong className="text-foreground">
              {formatCurrency(plan.observed_interest, currency)}
            </strong>
          </span>
          <span>
            Evidence <strong className="text-foreground">{plan.evidence_line_count} lines</strong>
          </span>
          <span>
            Missing{' '}
            <strong className="text-foreground">
              {plan.missing_fields.map((field) => field.replaceAll('_', ' ')).join(', ')}
            </strong>
          </span>
        </div>
        <p className="mt-3 border-l-2 border-border pl-3 text-sm leading-6 text-muted-foreground">
          {plan.limitation}
        </p>
        <div className="mt-4 divide-y divide-border" aria-label={`${plan.merchant} EMI evidence`}>
          {plan.components.map((component) => (
            <div
              key={component.statement_line_id}
              className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-2 text-sm"
            >
              <span className="min-w-0">
                <span className="block font-medium">
                  {component.component_kind.replace(/^emi_/, '').replaceAll('_', ' ')}
                  {component.installment_number
                    ? ` · instalment ${component.installment_number}`
                    : ''}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {formatDate(component.transaction_date)} · {component.description}
                </span>
              </span>
              <span className="money-value whitespace-nowrap font-semibold">
                {formatCurrency(component.amount, currency)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </Disclosure>
  );
}
