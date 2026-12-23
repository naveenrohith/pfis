import { useState } from 'react';
import { Popover } from '@base-ui/react/popover';
import { CheckCircle2 } from 'lucide-react';
import { AttentionList } from '@/features/attention/AttentionList';
import { useAttentionItems } from '@/features/attention/useAttentionItems';
import { useSync } from '@/features/workspace/SyncContext';
import { useDashboardUi } from './DashboardUiContext';
import { AttentionBell } from './AttentionBell';

/**
 * The one place that answers "what needs me?": connection problems, stale
 * sync, pending review, statement decisions, balance readiness and processing
 * health. Aggregates existing queries; no extra endpoints.
 */
export function AttentionCenter() {
  const [open, setOpen] = useState(false);
  const { running, runSync, gmailConnectUrl } = useSync();
  const { scrollTo } = useDashboardUi();
  const { items, loading } = useAttentionItems({ gmailConnectUrl, includeReview: true });
  const urgent = items.some((item) => item.severity === 'critical');

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger render={<AttentionBell count={items.length} urgent={urgent} />} />
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={6} className="z-[60]">
          <Popover.Popup className="w-[min(24rem,calc(100vw-1.5rem))] rounded-xl bg-card text-card-foreground shadow-overlay outline-none transition-[opacity,transform] duration-[120ms] data-[ending-style]:scale-[0.98] data-[starting-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <Popover.Title className="text-sm font-semibold">Needs attention</Popover.Title>
              {items.length ? (
                <span className="text-xs tabular-nums text-muted-foreground">{items.length}</span>
              ) : null}
            </div>
            <div className="max-h-[min(28rem,70vh)] overflow-y-auto px-4">
              {loading && !items.length ? (
                <p role="status" className="py-6 text-sm text-muted-foreground">
                  Checking your sources…
                </p>
              ) : items.length ? (
                <AttentionList
                  items={items}
                  running={running}
                  onSync={runSync}
                  onNavigate={(target) => scrollTo(target, 'push')}
                  onAction={() => setOpen(false)}
                />
              ) : (
                <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                  <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-success" />
                  You’re all caught up.
                </p>
              )}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
