import { Suspense } from 'react';
import { WorkspaceHeader } from '@/components/system/WorkspaceHeader';
import { useDashboardUi } from '@/app/DashboardUiContext';
import { useAccounts, useCashPocketBalance, useTransactions } from '@/features/workspace/queries';
import { useAuth } from '@/features/auth/AuthContext';
import { formatCurrency, formatDate } from '@/lib/format';
import { lazyWithRetry } from '@/lib/lazyWithRetry';

const ReviewSection = lazyWithRetry(
  () =>
    import('@/features/review/ReviewSection').then((module) => ({
      default: module.ReviewSection,
    })),
  'activity-review',
);
const TimelineSection = lazyWithRetry(
  () =>
    import('@/features/timeline/TimelineSection').then((module) => ({
      default: module.TimelineSection,
    })),
  'activity-timeline',
);
const TransactionsSection = lazyWithRetry(
  () =>
    import('@/features/transactions/TransactionsSection').then((module) => ({
      default: module.TransactionsSection,
    })),
  'activity-transactions',
);

type ActivityView = 'transactions' | 'review' | 'timeline';

export function ActivityExperience() {
  const { user } = useAuth();
  const transactions = useTransactions();
  const accounts = useAccounts();
  const { activeSection } = useDashboardUi();
  const pendingTransactionCount = (transactions.data ?? []).filter(
    (transaction) => !transaction.reviewed_flag,
  ).length;
  const cashAccount = (accounts.data ?? []).find(
    (account) => account.is_active && account.account_type === 'cash',
  );
  const cashPocket = useCashPocketBalance(cashAccount?.id);
  const view: ActivityView =
    activeSection === 'review' || activeSection === 'timeline' ? activeSection : 'transactions';

  return (
    <div id={view} className="scroll-mt-28 space-y-5">
      <WorkspaceHeader
        title="Activity"
        views={[
          { id: 'transactions', label: 'Transactions' },
          {
            id: 'review',
            label: pendingTransactionCount ? `Review (${pendingTransactionCount})` : 'Review',
          },
          { id: 'timeline', label: 'Timeline' },
        ]}
      />

      {cashAccount ? (
        <details className="rounded-xl bg-muted/50 px-4 text-sm">
          <summary className="focus-ring cursor-pointer py-3 font-bold">
            Cash in hand{' '}
            <span className="ml-2 tabular-nums">
              {cashPocket.isLoading
                ? 'Loading…'
                : cashPocket.data
                  ? formatCurrency(
                      cashPocket.data.balance,
                      cashPocket.data.currency ?? user?.currency,
                    )
                  : 'Unavailable'}
            </span>
          </summary>
          <div className="grid gap-4 pb-4 sm:grid-cols-2">
            <p className="mt-1 text-sm text-muted-foreground">
              ATM withdrawals are transfers into this pocket, not spend. Manual cash purchases
              linked to the cash account are counted as spend.
            </p>
            <dl className="grid min-w-[14rem] grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs font-semibold text-muted-foreground">Transfers in</dt>
                <dd className="font-bold tabular-nums">
                  {formatCurrency(
                    cashPocket.data?.transfers_in,
                    cashPocket.data?.currency ?? user?.currency,
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-muted-foreground">Cash spend</dt>
                <dd className="font-bold tabular-nums">
                  {formatCurrency(
                    cashPocket.data?.cash_spend,
                    cashPocket.data?.currency ?? user?.currency,
                  )}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs font-semibold text-muted-foreground">As of</dt>
                <dd>{formatDate(cashPocket.data?.as_of)}</dd>
              </div>
            </dl>
          </div>
        </details>
      ) : null}

      <div className="animate-fade-in">
        <Suspense
          fallback={
            <div
              role="status"
              aria-label={`Loading ${view}`}
              className="h-72 animate-soft-pulse rounded-xl bg-muted"
            />
          }
        >
          {view === 'transactions' ? <TransactionsSection embedded /> : null}
          {view === 'review' ? <ReviewSection embedded /> : null}
          {view === 'timeline' ? <TimelineSection embedded /> : null}
        </Suspense>
      </div>
    </div>
  );
}
