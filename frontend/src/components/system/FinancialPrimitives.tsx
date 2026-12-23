import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Disclosure } from '@/components/ui/Disclosure';

export function LedgerRow({
  leading,
  title,
  subtitle,
  amount,
  meta,
  selected,
  onSelect,
  className,
}: {
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  amount?: React.ReactNode;
  meta?: React.ReactNode;
  selected?: boolean;
  onSelect?: () => void;
  className?: string;
}) {
  const content = (
    <>
      {leading ? (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted text-sm font-semibold text-muted-foreground">
          {leading}
        </span>
      ) : null}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm font-semibold tracking-tight">{title}</span>
        {subtitle ? (
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{subtitle}</span>
        ) : null}
      </span>
      {meta ? <span className="hidden text-xs text-muted-foreground sm:block">{meta}</span> : null}
      {amount ? <span className="money-value shrink-0 text-sm">{amount}</span> : null}
      {onSelect ? (
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      ) : null}
    </>
  );

  const classes = cn(
    'flex min-h-[64px] min-w-0 w-full items-center gap-3 border-b border-border/65 px-2 py-3 last:border-b-0 transition-colors',
    selected ? 'bg-primary/10' : 'hover:bg-muted/40',
    className,
  );

  return onSelect ? (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(classes, 'focus-ring')}
    >
      {content}
    </button>
  ) : (
    <div className={classes}>{content}</div>
  );
}

export function ChartFrame({
  title,
  description,
  summary,
  children,
  dataTable,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  summary: string;
  children: React.ReactNode;
  dataTable?: React.ReactNode;
  className?: string;
}) {
  return (
    <figure className={cn('min-w-0', className)}>
      <figcaption className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
          {description ? (
            <div className="mt-1 text-sm text-muted-foreground">{description}</div>
          ) : null}
        </div>
      </figcaption>
      <p className="sr-only">{summary}</p>
      <div aria-hidden="true">{children}</div>
      {dataTable ? (
        <Disclosure summary="View chart data" className="mt-4 border-t border-border pt-2">
          <div className="overflow-x-auto text-sm">{dataTable}</div>
        </Disclosure>
      ) : null}
    </figure>
  );
}
