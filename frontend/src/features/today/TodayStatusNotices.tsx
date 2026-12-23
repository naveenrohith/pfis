import { ArrowRight, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { formatDate, formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { TodayStaleSync, TodayUnavailableSignal } from './todayState';

const UNAVAILABLE_SIGNAL_LABELS: Record<TodayUnavailableSignal, string> = {
  summary: 'the monthly summary',
  'safe-to-spend': 'Safe to spend',
  'action-status': 'action status',
};

export function TodayStatusNotices({
  stale,
  unavailable,
  retrying,
  onRetry,
  onOpenSources,
}: {
  stale: TodayStaleSync | null;
  unavailable: TodayUnavailableSignal[];
  retrying: boolean;
  onRetry: () => void;
  onOpenSources: () => void;
}) {
  if (!stale && !unavailable.length) return null;
  const signalList = formatList(unavailable.map((signal) => UNAVAILABLE_SIGNAL_LABELS[signal]));
  const staleTitle =
    stale?.reason === 'failed' ? 'The latest sync did not finish' : 'Showing last known values';

  return (
    <div className="space-y-3">
      {stale ? (
        <Callout
          tone="attention"
          role="status"
          aria-label={staleTitle}
          title={staleTitle}
          action={
            <Button type="button" size="sm" variant="outline" onClick={onOpenSources}>
              Review data sources <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Button>
          }
        >
          {stale.lastSyncedAt
            ? `Sources last synced ${formatDate(stale.lastSyncedAt)} at ${formatTime(stale.lastSyncedAt)}.`
            : 'Sources have not completed a sync yet.'}{' '}
          Newer activity may be missing.
        </Callout>
      ) : null}
      {unavailable.length ? (
        <Callout
          tone="attention"
          role="status"
          aria-label="Some signals could not be refreshed"
          title="Some signals could not be refreshed"
          action={
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-disabled={retrying || undefined}
              onClick={() => {
                if (!retrying) onRetry();
              }}
            >
              <RefreshCw
                aria-hidden="true"
                className={cn('h-4 w-4', retrying && 'motion-safe:animate-spin')}
              />
              {retrying ? 'Retrying…' : 'Retry unavailable signals'}
            </Button>
          }
        >
          PFIS could not refresh {signalList}.{' '}
          {unavailable.includes('summary')
            ? 'The figures below are from the last successful load.'
            : 'The rest of this page is unaffected.'}
        </Callout>
      ) : null}
    </div>
  );
}

function formatList(items: string[]) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
