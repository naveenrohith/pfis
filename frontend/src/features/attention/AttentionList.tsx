import { Button, ButtonLink } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { AttentionAction, AttentionItem, AttentionSeverity } from './useAttentionItems';

const severityDot: Record<AttentionSeverity, string> = {
  critical: 'bg-danger',
  attention: 'bg-warning',
  info: 'bg-info',
};

const severityLabel: Record<AttentionSeverity, string> = {
  critical: 'Needs action',
  attention: 'Attention',
  info: 'For review',
};

export function AttentionList({
  items,
  running,
  onSync,
  onNavigate,
  onAction,
  className,
}: {
  items: AttentionItem[];
  running: boolean;
  onSync: () => void;
  onNavigate: (target: string) => void;
  /** Called after any action, e.g. to close a popover. */
  onAction?: () => void;
  className?: string;
}) {
  return (
    <ul className={cn('divide-y divide-border', className)}>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <li key={item.key} className="flex items-start gap-3 py-3">
            <span className="relative mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
              <Icon aria-hidden="true" className="h-4 w-4" />
              <span
                aria-hidden="true"
                className={cn(
                  'absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-card',
                  severityDot[item.severity],
                )}
              />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">
                <span className="sr-only">{severityLabel[item.severity]}: </span>
                {item.title}
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">{item.detail}</p>
              <div className="mt-2">
                <AttentionActionButton
                  action={item.action}
                  running={running}
                  onSync={onSync}
                  onNavigate={onNavigate}
                  onAction={onAction}
                />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function AttentionActionButton({
  action,
  running,
  onSync,
  onNavigate,
  onAction,
}: {
  action: AttentionAction;
  running: boolean;
  onSync: () => void;
  onNavigate: (target: string) => void;
  onAction?: () => void;
}) {
  if (action.kind === 'link') {
    return (
      <ButtonLink href={action.href} size="sm" onClick={onAction}>
        {action.label}
      </ButtonLink>
    );
  }
  if (action.kind === 'sync') {
    return (
      <Button
        size="sm"
        variant="outline"
        disabled={running}
        onClick={() => {
          onSync();
          onAction?.();
        }}
      >
        {running ? 'Syncing…' : action.label}
      </Button>
    );
  }
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => {
        onNavigate(action.target);
        onAction?.();
      }}
    >
      {action.label}
    </Button>
  );
}
