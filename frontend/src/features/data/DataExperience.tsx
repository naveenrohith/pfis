import { Suspense } from 'react';
import { RefreshCw, SlidersHorizontal } from 'lucide-react';
import { useDashboardUi } from '@/app/DashboardUiContext';
import { viewForSection } from '@/app/workspaceNavigation';
import { Section } from '@/components/system/PageHeader';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Disclosure } from '@/components/ui/Disclosure';
import { SectionSkeleton } from '@/components/ui/Skeleton';
import { useSync } from '@/features/workspace/SyncContext';
import { useAutoSyncStatus, useSyncStatus } from '@/features/workspace/queries';
import { formatDate, formatTime, humanizeCode } from '@/lib/format';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { cn } from '@/lib/utils';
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

type SettingsView = 'inbox' | 'statements' | 'settings' | 'privacy' | 'pipeline';
const SETTINGS_VIEWS: SettingsView[] = ['inbox', 'statements', 'settings', 'privacy', 'pipeline'];

export function DataExperience() {
  const { activeSection, scrollTo, setCustomizeOpen } = useDashboardUi();
  const { running, runSync, gmailConnectUrl } = useSync();
  const resolved = viewForSection(activeSection) as SettingsView | null;
  const view: SettingsView = resolved && SETTINGS_VIEWS.includes(resolved) ? resolved : 'inbox';

  return (
    <div id={view} className="space-y-8">
      {view === 'inbox' ? (
        <>
          <ConnectionStatusBar />
          <NeedsAttentionCenter
            running={running}
            gmailConnectUrl={gmailConnectUrl}
            runSync={runSync}
            onNavigate={scrollTo}
          />
        </>
      ) : null}

      <div className="animate-fade-in">
        <Suspense fallback={<SectionSkeleton label={view} />}>
          {view === 'inbox' ? <InboxSection embedded /> : null}
          {view === 'statements' ? <StatementImportSection /> : null}
          {view === 'settings' ? (
            <div className="space-y-8">
              <div className="grid gap-6 xl:grid-cols-2">
                <FinancialDaySettings />
                <Section
                  title="Dashboard layout"
                  description="Choose which Today panels appear and how dense the layout is."
                  as="h2"
                >
                  <Button variant="outline" onClick={() => setCustomizeOpen(true)}>
                    <SlidersHorizontal aria-hidden="true" className="h-4 w-4" /> Customize
                  </Button>
                </Section>
              </div>
              <PreferencePolicySettings />
            </div>
          ) : null}
          {view === 'privacy' ? (
            <div className="space-y-8">
              <RawEmailRetentionSettings />
              <div className="grid gap-6 xl:grid-cols-2">
                <DataExportSettings />
                <AccountDeletionSettings />
              </div>
            </div>
          ) : null}
          {view === 'pipeline' ? (
            <div className="space-y-6">
              <OperationalStatusCard onNavigate={scrollTo} />
              <Disclosure variant="panel" summary="Processing details">
                <PipelineHealthSection embedded />
              </Disclosure>
              <Disclosure variant="panel" summary="Intelligence readiness">
                <IntelligenceReadinessPanel />
              </Disclosure>
              <Disclosure variant="panel" summary="Product boundary">
                <ProductBoundaryCard />
              </Disclosure>
              <Disclosure variant="panel" summary="History backfill">
                <TemporalHistoryBackfillSettings />
              </Disclosure>
            </div>
          ) : null}
        </Suspense>
      </div>
    </div>
  );
}

/** Gmail connection state with the one in-page sync control. */
function ConnectionStatusBar() {
  const { running, runSync, gmailConnectUrl } = useSync();
  const status = useSyncStatus();
  const autoSync = useAutoSyncStatus();
  const auto = autoSync.data;
  const needsConnection =
    autoSync.isSuccess &&
    (auto === null ||
      auto?.connection_status === 'reauthorization_required' ||
      (auto?.status === 'paused' && Boolean(auto.error)));
  const connected = autoSync.isSuccess && !needsConnection;
  const latest = status.data?.latest_status;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden="true"
          className={cn(
            'h-2.5 w-2.5 shrink-0 rounded-full',
            connected ? 'bg-success' : needsConnection ? 'bg-danger' : 'bg-muted-foreground/40',
          )}
        />
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            Gmail ·{' '}
            {autoSync.isLoading
              ? 'Checking…'
              : needsConnection
                ? auto === null
                  ? 'Not connected'
                  : 'Needs reconnecting'
                : 'Connected'}
          </p>
          <p className="text-sm text-muted-foreground">
            {auto?.last_synced_at
              ? `Last synced ${formatDate(auto.last_synced_at)} at ${formatTime(auto.last_synced_at)}`
              : 'No completed sync yet'}
            {latest ? ` · Last run ${humanizeCode(latest)}` : ''}
          </p>
        </div>
      </div>
      {needsConnection ? (
        gmailConnectUrl ? (
          <ButtonLink href={gmailConnectUrl} size="sm">
            {auto === null ? 'Connect Gmail' : 'Reconnect Gmail'}
          </ButtonLink>
        ) : null
      ) : (
        <Button
          size="sm"
          variant="outline"
          onClick={runSync}
          disabled={running || autoSync.isLoading || auto?.status === 'running'}
        >
          <RefreshCw
            aria-hidden="true"
            className={cn('h-4 w-4', running && 'motion-safe:animate-spin')}
          />
          {running ? 'Syncing' : 'Sync now'}
        </Button>
      )}
    </div>
  );
}
