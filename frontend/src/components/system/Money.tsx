import { CheckCircle2, CircleDashed, Waves } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * Provenance of a money value.
 * - verified: from a statement, bank balance or confirmed transaction
 * - estimated: derived/projected by PFIS
 * - missing: PFIS lacks the evidence to show a value
 */
export type Provenance = 'verified' | 'estimated' | 'missing';

const PROVENANCE_LABEL: Record<Provenance, string> = {
  verified: 'Verified',
  estimated: 'Estimated',
  missing: 'Evidence needed',
};

const PROVENANCE_ICON: Record<Provenance, React.ReactNode> = {
  verified: <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-success" />,
  estimated: <Waves aria-hidden="true" className="h-3.5 w-3.5 text-info" />,
  missing: <CircleDashed aria-hidden="true" className="h-3.5 w-3.5 text-warning" />,
};

// Popover machinery (floating positioning) stays out of the initial route.
const InfoPopover = lazy(() =>
  import('@/components/ui/Tooltip').then((module) => ({ default: module.InfoPopover })),
);

/**
 * A small tick next to a number that explains where it came from on demand,
 * replacing inline caveat sentences.
 */
export function ProvenanceMark({
  provenance,
  detail,
  source,
  asOf,
  className,
}: {
  provenance: Provenance;
  /** One sentence explaining the value, shown in the popover. */
  detail?: React.ReactNode;
  source?: React.ReactNode;
  asOf?: React.ReactNode;
  className?: string;
}) {
  const label = PROVENANCE_LABEL[provenance];
  const trigger = (
    <button
      type="button"
      aria-label={`${label}: how this value was derived`}
      className={cn(
        'focus-ring inline-grid h-6 w-6 shrink-0 place-items-center rounded-full align-middle transition-colors hover:bg-muted [@media(pointer:coarse)]:h-8 [@media(pointer:coarse)]:w-8',
        className,
      )}
    >
      {PROVENANCE_ICON[provenance]}
    </button>
  );
  return (
    <Suspense fallback={trigger}>
      <InfoPopover title={label} trigger={trigger}>
        {detail ? <p>{detail}</p> : null}
        {source || asOf ? (
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            {source ? (
              <>
                <dt className="text-muted-foreground">Source</dt>
                <dd className="text-foreground">{source}</dd>
              </>
            ) : null}
            {asOf ? (
              <>
                <dt className="text-muted-foreground">As of</dt>
                <dd className="text-foreground">{asOf}</dd>
              </>
            ) : null}
          </dl>
        ) : null}
      </InfoPopover>
    </Suspense>
  );
}

const moneySize = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-2xl',
  xl: 'text-[2rem] leading-none sm:text-[2.5rem]',
} as const;

/** Tabular money value. Missing values render a dash, never "₹0". */
export function Money({
  value,
  currency = 'INR',
  size = 'md',
  tone = 'default',
  signed = false,
  className,
}: {
  value: number | null | undefined;
  currency?: string;
  size?: keyof typeof moneySize;
  tone?: 'default' | 'positive' | 'negative' | 'muted';
  signed?: boolean;
  className?: string;
}) {
  const missing = value === null || value === undefined || Number.isNaN(value);
  const sign = signed && !missing && value > 0 ? '+' : '';
  return (
    <span
      className={cn(
        'money-value whitespace-nowrap',
        moneySize[size],
        tone === 'positive' && 'text-success',
        tone === 'negative' && 'text-danger',
        (tone === 'muted' || missing) && 'text-muted-foreground',
        className,
      )}
    >
      {missing ? (
        <>
          <span aria-hidden="true">—</span>
          <span className="sr-only">Not available</span>
        </>
      ) : (
        `${sign}${formatCurrency(value, currency)}`
      )}
    </span>
  );
}
