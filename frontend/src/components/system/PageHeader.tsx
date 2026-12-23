import { cn } from '@/lib/utils';

/**
 * The one page-level heading per view. Destination/view navigation lives in
 * the app shell, so this only carries title, context (period / as-of) and actions.
 */
export function PageHeader({
  title,
  context,
  actions,
  className,
  titleId,
}: {
  title: React.ReactNode;
  /** Short context line, e.g. "December 2026" or "As of 22 Dec". */
  context?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  titleId?: string;
}) {
  return (
    <header
      className={cn(
        'flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6',
        className,
      )}
    >
      <div className="min-w-0">
        <h1
          id={titleId}
          className="text-balance text-2xl font-extrabold leading-tight tracking-[-0.02em] sm:text-[1.75rem]"
        >
          {title}
        </h1>
        {context ? <div className="mt-1 text-sm text-muted-foreground">{context}</div> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** Titled content group: one heading, at most one helper line, optional action. */
export function Section({
  title,
  description,
  action,
  children,
  className,
  id,
  as: Heading = 'h2',
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
  as?: 'h2' | 'h3';
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section id={id} aria-labelledby={headingId} className={cn('space-y-3', className)}>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <Heading
            id={headingId}
            className={cn(
              'font-semibold tracking-[-0.01em]',
              Heading === 'h2' ? 'text-base sm:text-lg' : 'text-base',
            )}
          >
            {title}
          </Heading>
          {description ? (
            <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

/** Bordered container for a group of rows or a chart. No tinted fills. */
export function Panel({
  children,
  className,
  padded = true,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { padded?: boolean }) {
  return (
    <div
      className={cn('rounded-xl border border-border bg-card', padded && 'p-4 sm:p-5', className)}
      {...props}
    >
      {children}
    </div>
  );
}
