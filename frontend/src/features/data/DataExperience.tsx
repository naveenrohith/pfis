import { Suspense } from 'react';
import { formatDate, formatTime } from '@/lib/format';
import { RefreshCw, SlidersHorizontal, Wifi } from 'lucide-react';
import { useDashboardUi } from '@/app/DashboardUiContext';
import { WorkspaceHeader } from '@/components/system/WorkspaceHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useSync } from '@/features/workspace/SyncContext';
import { useAutoSyncStatus, useSyncStatus } from '@/features/workspace/queries';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { AccountDeletionSettings } from './AccountDeletionSettings';
import { DataExportSettings } from './DataExportSettings';
import { FinancialDaySettings } from './FinancialDaySettings';
import { IntelligenceReadinessPanel } from './IntelligenceReadinessPanel';
import { NeedsAttentionCenter } from './NeedsAttentionCenter';
import { OperationalStatusCard } from './OperationalStatusCard';
import { PreferencePolicySettings } from './PreferencePolicySettings';
import { RawEmailRetentionSettings } from './RawEmailRetentionSettings';
import { ProductBoundaryCard } from './ProductBoundaryCard';
import { TemporalHistoryBackfillSettings } from './TemporalHistoryBackfillSettings';

const InboxSection = lazyWithRetry(
  () =>
    import('@/features/inbox/InboxSection').then((module) => ({ default: module.InboxSection })),
  'data-inbox',
);
const PipelineHealthSection = lazyWithRetry(
  () =>
    import('@/features/pipeline/PipelineHealthSection').then((module) => ({
      default: module.PipelineHealthSection,
    })),
  'data-pipeline',
);
const StatementImportSection = lazyWithRetry(
  () =>
    import('@/features/data/StatementImportSection').then((module) => ({
      default: module.StatementImportSection,
    })),
  'data-statements',
);

type DataView = 'inbox' | 'pipeline' | 'statements' | 'settings';

export function DataExperience() {
  const { activeSection, scrollTo, setCustomizeOpen } = useDashboardUi();
  const { running, updateChannelLabel, updateChannelVariant, runSync, gmailConnectUrl } = useSync();
  const status = useSyncStatus();
  const autoSync = useAutoSyncStatus();
  const view: DataView =
    activeSection === 'pipeline' || activeSection === 'statements' || activeSection === 'settings'
      ? activeSection
      : 'inbox';
  const needsConnection =
    autoSync.isSuccess &&
    (autoSync.data === null ||
      autoSync.data?.connection_status === 'reauthorization_required' ||
      (autoSync.data?.status === 'paused' && Boolean(autoSync.data.error)));

  return (
    <div id={view} className="scroll-mt-28 space-y-5">
      <WorkspaceHeader
        title="Data"
        views={[
          { id: 'inbox', label: 'Connections' },
          { id: 'statements', label: 'Statements' },
          { id: 'settings', label: 'Preferences & privacy' },
          { id: 'pipeline', label: 'Diagnostics' },
        ]}
        action={
          view === 'settings' ? (
            <Button variant="outline" onClick={() => setCustomizeOpen(true)}>
              <SlidersHorizontal aria-hidden="true" className="h-4 w-4" /> Customize dashboard
            </Button>
          ) : view === 'inbox' ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={updateChannelVariant}>
                <Wifi aria-hidden="true" className="h-3.5 w-3.5" /> {updateChannelLabel}
              </Badge>
              {autoSync.data?.last_synced_at && (
                <span className="text-sm text-muted-foreground">
                  Last sync · {formatDate(autoSync.data.last_synced_at)}{' '}
                  {formatTime(autoSync.data.last_synced_at)}
                </span>
              )}
              {needsConnection && !gmailConnectUrl && (
                <Button variant="outline" onClick={() => scrollTo('inbox')}>
                  Open Connections
                </Button>
              )}
              {!needsConnection && (
                <Button
                  onClick={runSync}
                  disabled={running || autoSync.isLoading || autoSync.data?.status === 'running'}
                >
                  <RefreshCw
                    aria-hidden="true"
                    className={`h-4 w-4 ${running ? 'animate-spin' : ''}`}
                  />
                  {running ? 'Syncing' : 'Sync now'}
                </Button>
              )}
            </div>
          ) : null
        }
      />

      {view === 'inbox' && (
        <NeedsAttentionCenter
          running={running}
          gmailConnectUrl={gmailConnectUrl}
          runSync={runSync}
          onNavigate={scrollTo}
        />
      )}

      <div className="animate-fade-in">
        <Suspense fallback={<DataSkeleton label={view} />}>
          {view === 'inbox' ? <InboxSection embedded /> : null}
          {view === 'pipeline' ? (
            <div className="space-y-6">
              <section
                aria-label="Latest diagnostic run"
                className="flex flex-col gap-2 rounded-xl border border-border/70 bg-card px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <span className="font-extrabold">Diagnostics</span>
                <span className="text-muted-foreground">
                  {status.data?.latest_status
                    ? `Last run: ${status.data.latest_status}`
                    : 'No completed sync run yet'}
                </span>
              </section>

              <OperationalStatusCard onNavigate={scrollTo} />
              <details className="space-y-4">
                <summary className="focus-ring cursor-pointer py-3 font-bold">
                  Processing details and data coverage
                </summary>
                <PipelineHealthSection embedded />
                <IntelligenceReadinessPanel />
                <ProductBoundaryCard />
              </details>
            </div>
          ) : null}
          {view === 'statements' ? <StatementImportSection /> : null}
          {view === 'settings' ? (
            <div className="space-y-6">
              <section aria-labelledby="preferences-title" className="space-y-4">
                <h2 id="preferences-title" className="text-xl font-bold">
                  Preferences &amp; privacy
                </h2>
                <div className="grid gap-6 xl:grid-cols-2">
                  <FinancialDaySettings />
                  <RawEmailRetentionSettings />
                </div>
                <PreferencePolicySettings />
              </section>
              <section aria-labelledby="privacy-title" className="space-y-4">
                <h2 id="privacy-title" className="text-xl font-bold">
                  Export or delete your data
                </h2>
                <div className="grid gap-6 xl:grid-cols-2">
                  <DataExportSettings />
                  <AccountDeletionSettings />
                </div>
              </section>
              <details className="rounded-xl border border-border/70 bg-card p-5 sm:p-6">
                <summary className="focus-ring cursor-pointer rounded text-base font-extrabold">
                  Advanced data maintenance
                </summary>
                <div className="mt-5">
                  <TemporalHistoryBackfillSettings />
                </div>
              </details>
            </div>
          ) : null}
        </Suspense>
      </div>
    </div>
  );
}

function DataSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={`Loading ${label}`}
      className="h-80 animate-soft-pulse rounded-xl bg-muted"
    />
  );
}
