import { AlertTriangle, Info, OctagonAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

export type CalloutTone = 'info' | 'attention' | 'critical';

const toneStyles: Record<CalloutTone, { container: string; icon: React.ReactNode }> = {
  info: {
    container: 'border-info/30 bg-info/[0.06]',
    icon: <Info aria-hidden="true" className="h-4 w-4 text-info" />,
  },
  attention: {
    container: 'border-warning/35 bg-warning/[0.07]',
    icon: <AlertTriangle aria-hidden="true" className="h-4 w-4 text-warning" />,
  },
  critical: {
    container: 'border-danger/35 bg-danger/[0.06]',
    icon: <OctagonAlert aria-hidden="true" className="h-4 w-4 text-danger" />,
  },
};

/** One-line status notice: what happened plus at most one action. */
export function Callout({
  tone = 'info',
  title,
  children,
  action,
  className,
  role,
  'aria-label': ariaLabel,
}: {
  tone?: CalloutTone;
  title: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  role?: 'status' | 'alert';
  'aria-label'?: string;
}) {
  const styles = toneStyles[tone];
  return (
    <div
      role={role ?? (tone === 'critical' ? 'alert' : 'status')}
      aria-label={ariaLabel}
      className={cn(
        'flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center',
        styles.container,
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="mt-0.5 shrink-0">{styles.icon}</span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">{title}</p>
          {children ? <div className="mt-0.5 text-sm text-muted-foreground">{children}</div> : null}
        </div>
      </div>
      {action ? <div className="shrink-0 pl-7 sm:pl-0">{action}</div> : null}
    </div>
  );
}
