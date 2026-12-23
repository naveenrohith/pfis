import { cn } from '@/lib/utils';

/** Label above a value. Use inside StatGroup for a row of headline figures. */
export function Stat({
  label,
  value,
  hint,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 flex items-center gap-1 text-xl font-semibold tabular-nums tracking-tight">
        {value}
      </dd>
      {hint ? <dd className="mt-0.5 text-sm text-muted-foreground">{hint}</dd> : null}
    </div>
  );
}

export function StatGroup({
  children,
  className,
  'aria-label': ariaLabel,
}: {
  children: React.ReactNode;
  className?: string;
  'aria-label'?: string;
}) {
  return (
    <dl
      aria-label={ariaLabel}
      className={cn(
        'grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]',
        className,
      )}
    >
      {children}
    </dl>
  );
}

export interface KeyValueItem {
  key: string;
  label: React.ReactNode;
  value: React.ReactNode;
}

/** Ruled label/value rows (Stripe-style detail). */
export function KeyValueList({
  items,
  className,
  'aria-label': ariaLabel,
}: {
  items: KeyValueItem[];
  className?: string;
  'aria-label'?: string;
}) {
  return (
    <dl aria-label={ariaLabel} className={cn('divide-y divide-border', className)}>
      {items.map((item) => (
        <div key={item.key} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className="min-w-0 text-right font-medium tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
