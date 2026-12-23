import { AlertTriangle, FileSearch, Landmark, ListChecks, RefreshCw, Wifi, Wrench } from 'lucide-react';
import {
  useAutoSyncStatus,
  useBalanceProviderStatus,
  useDepositStatementReviewItems,
  useOperationalHealth,
  useStatementAnalysisReviews,
  useSyncStatus,
  useTransactions,
} from '@/features/workspace/queries';
import { formatDate, formatTime } from '@/lib/format';

export type AttentionSeverity = 'critical' | 'attention' | 'info';

export type AttentionAction =
  | { kind: 'navigate'; label: string; target: string }
  | { kind: 'link'; label: string; href: string }
  | { kind: 'sync'; label: string };

export interface AttentionItem {
  key: string;
  title: string;
  detail: string;
  severity: AttentionSeverity;
  icon: typeof AlertTriangle;
  action: AttentionAction;
}

const STALE_SYNC_AFTER_MS = 24 * 60 * 60 * 1000;

/**
 * One aggregation of everything that needs the user, shared by the top-bar
 * attention center and Settings › Connections. Reads existing queries only.
 */
export function useAttentionItems({
  gmailConnectUrl,
  includeReview = false,
}: {
  gmailConnectUrl: string | null;
  includeReview?: boolean;
}) {
  const syncStatus = useSyncStatus();
  const autoSync = useAutoSyncStatus();
  const statementReviews = useStatementAnalysisReviews();
  const depositReviews = useDepositStatementReviewItems();
  const providerStatus = useBalanceProviderStatus();
  const operationalHealth = useOperationalHealth();
  const transactions = useTransactions();

  const items: AttentionItem[] = [];
  const auto = autoSync.data;
  const latestSyncStatus =
    syncStatus.data?.latest_status ?? syncStatus.data?.runs?.[0]?.status ?? undefined;
  const connectAction: AttentionAction = gmailConnectUrl
    ? { kind: 'link', label: auto === null ? 'Connect Gmail' : 'Reconnect Gmail', href: gmailConnectUrl }
    : { kind: 'navigate', label: 'Review connections', target: 'inbox' };

  if (autoSync.isSuccess && auto === null) {
    items.push({
      key: 'gmail-disconnected',
      title: 'Connect Gmail to import automatically',
      detail: 'No inbox is connected for new transaction emails.',
      severity: 'critical',
      icon: Wifi,
      action: connectAction,
    });
  } else if (auto?.status === 'paused' || auto?.connection_status === 'reauthorization_required') {
    items.push({
      key: 'gmail-reauthorize',
      title: 'Reconnect Gmail',
      detail: auto.error || 'Google needs a fresh authorization before PFIS can import mail.',
      severity: 'critical',
      icon: Wifi,
      action: connectAction,
    });
  } else if (auto?.last_synced_at && isStale(auto.last_synced_at)) {
    items.push({
      key: 'sync-stale',
      title: 'Inbox data is out of date',
      detail: `Last synced ${formatDate(auto.last_synced_at)} at ${formatTime(auto.last_synced_at)}.`,
      severity: 'attention',
      icon: RefreshCw,
      action: { kind: 'sync', label: 'Sync now' },
    });
  } else if (latestSyncStatus && ['failed', 'error'].includes(latestSyncStatus)) {
    items.push({
      key: 'sync-failed',
      title: 'The last sync did not finish',
      detail: 'Retry to import any new transaction emails.',
      severity: 'attention',
      icon: RefreshCw,
      action: { kind: 'sync', label: 'Sync now' },
    });
  }

  if (includeReview) {
    const pending = (transactions.data ?? []).filter((item) => !item.reviewed_flag).length;
    if (pending > 0) {
      items.push({
        key: 'transactions-review',
        title: `${pending} ${pending === 1 ? 'transaction needs' : 'transactions need'} review`,
        detail: 'Confirm category and amount so totals stay accurate.',
        severity: 'info',
        icon: ListChecks,
        action: { kind: 'navigate', label: 'Review', target: 'review' },
      });
    }
  }

  const pendingStatementReviews =
    statementReviews.data?.filter((item) => item.status === 'pending_review').length ?? 0;
  if (pendingStatementReviews > 0) {
    items.push({
      key: 'statement-layout-review',
      title: 'Statements waiting for your decision',
      detail: `${pendingStatementReviews} ${
        pendingStatementReviews === 1 ? 'statement needs' : 'statements need'
      } an import decision.`,
      severity: 'attention',
      icon: FileSearch,
      action: { kind: 'navigate', label: 'Review statements', target: 'statements' },
    });
  }

  const depositReviewCount = depositReviews.data?.length ?? 0;
  if (depositReviewCount > 0) {
    items.push({
      key: 'deposit-rail-review',
      title: 'Classify bank statement rows',
      detail: `${depositReviewCount} ${
        depositReviewCount === 1 ? 'row needs' : 'rows need'
      } a payment method before import.`,
      severity: 'attention',
      icon: FileSearch,
      action: { kind: 'navigate', label: 'Review rows', target: 'statements' },
    });
  }

  const provider = providerStatus.data;
  if (provider && provider.status !== 'ready') {
    items.push({
      key: 'provider-readiness',
      title: 'Account balances need checking',
      detail: provider.next_step || 'Balance evidence is not ready for account positions yet.',
      severity: provider.status === 'blocked' || provider.status === 'overdue' ? 'critical' : 'info',
      icon: Landmark,
      action: { kind: 'navigate', label: 'Review accounts', target: 'networth' },
    });
  }

  const health = operationalHealth.data;
  if (health && (health.status !== 'healthy' || health.data_warnings.length > 0)) {
    items.push({
      key: 'operational-health',
      title: health.status === 'needs_repair' ? 'Processing needs repair' : 'Data health notes',
      detail:
        health.status_reasons[0] ||
        health.data_warnings[0] ||
        'A processing check needs attention.',
      severity: health.status === 'needs_repair' ? 'critical' : 'attention',
      icon: Wrench,
      action: { kind: 'navigate', label: 'Open advanced', target: 'pipeline' },
    });
  }

  const loading =
    syncStatus.isLoading ||
    autoSync.isLoading ||
    statementReviews.isLoading ||
    depositReviews.isLoading ||
    providerStatus.isLoading ||
    operationalHealth.isLoading;

  const severityRank: Record<AttentionSeverity, number> = { critical: 0, attention: 1, info: 2 };
  items.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  return { items, loading };
}

function isStale(value: string): boolean {
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) && Date.now() - timestamp > STALE_SYNC_AFTER_MS;
}
