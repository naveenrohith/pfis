import { Money, ProvenanceMark, type Provenance } from './Money';
import { cn } from '@/lib/utils';

export interface SettlementTerm {
  key: string;
  label: string;
  value: number | null | undefined;
  /** How the term combines with the running total. The first term is the opening value. */
  operator?: '+' | '−';
  provenance?: Provenance;
  detail?: React.ReactNode;
  onSelect?: () => void;
}

/**
 * PFIS signature: a ruled passbook equation, e.g.
 * Balance − Commitments − Reserves = Safe to spend.
 */
export function SettlementLine({
  terms,
  result,
  compact = false,
  currency = 'INR',
  className,
  'aria-label': ariaLabel = 'Settlement',
}: {
  terms: SettlementTerm[];
  result: Omit<SettlementTerm, 'operator'> & { tone?: 'default' | 'positive' | 'negative' };
  compact?: boolean;
  currency?: string;
  className?: string;
  'aria-label'?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'rounded-xl border border-border bg-card',
        compact ? 'p-4' : 'p-5 sm:p-6',
        className,
      )}
    >
      <ol
        className={cn(
          'grid gap-x-6 gap-y-3',
          compact ? 'grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]' : 'grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]',
        )}
      >
        {terms.map((term, index) => (
          <li key={term.key} className="min-w-0">
            <TermLabel term={term} showOperator={index > 0} />
            <div className="mt-1 flex items-center gap-1">
              <Money value={term.value} currency={currency} size={compact ? 'md' : 'lg'} />
              {term.provenance ? (
                <ProvenanceMark provenance={term.provenance} detail={term.detail} />
              ) : null}
            </div>
          </li>
        ))}
      </ol>
      <div
        className={cn(
          'mt-4 flex flex-wrap items-end justify-between gap-3 border-t-2 border-double border-foreground/25 pt-4',
        )}
      >
        <TermLabel term={result} showOperator={false} prefix="=" />
        <div className="flex items-center gap-1.5">
          <Money
            value={result.value}
            currency={currency}
            size={compact ? 'lg' : 'xl'}
            tone={result.tone === 'negative' ? 'negative' : 'default'}
          />
          {result.provenance ? (
            <ProvenanceMark provenance={result.provenance} detail={result.detail} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function TermLabel({
  term,
  showOperator,
  prefix,
}: {
  term: Pick<SettlementTerm, 'label' | 'operator' | 'onSelect'>;
  showOperator: boolean;
  prefix?: string;
}) {
  const operator = prefix ?? (showOperator ? (term.operator ?? '−') : null);
  const content = (
    <>
      {operator ? (
        <span aria-hidden="true" className="mr-1.5 font-semibold text-foreground/60">
          {operator}
        </span>
      ) : null}
      {term.label}
    </>
  );
  if (term.onSelect) {
    return (
      <button
        type="button"
        onClick={term.onSelect}
        className="focus-ring rounded text-left text-sm text-muted-foreground underline decoration-border decoration-dotted underline-offset-4 hover:text-foreground"
      >
        {content}
      </button>
    );
  }
  return <span className="text-sm text-muted-foreground">{content}</span>;
}
