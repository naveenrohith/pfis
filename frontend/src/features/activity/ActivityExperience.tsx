import { Suspense, useState } from 'react';
import { useDashboardUi } from '@/app/DashboardUiContext';
import { viewForSection } from '@/app/workspaceNavigation';
import { KeyValueList } from '@/components/system/Stat';
import { Disclosure } from '@/components/ui/Disclosure';
import { Segmented } from '@/components/ui/Segmented';
import { SectionSkeleton } from '@/components/ui/Skeleton';
import { useAccounts, useCashPocketBalance } from '@/features/workspace/queries';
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

type LedgerLayout = 'list' | 'day';

export function ActivityExperience() {
  const { activeSection } = useDashboardUi();
  const view = viewForSection(activeSection) === 'review' ? 'review' : 'transactions';

  return (
    <div id={view} className="space-y-6">
      {view === 'transactions' ? (
        <LedgerView key={activeSection === 'timeline' ? 'day' : 'list'} />
      ) : (
        <Suspense fallback={<SectionSkeleton label="review queue" />}>
          <ReviewSection />
        </Suspense>
      )}
    </div>
  );
}

function LedgerView() {
  const { activeSection, scrollTo } = useDashboardUi();
  const [layout, setLayout] = useState<LedgerLayout>(activeSection === 'timeline' ? 'day' : 'list');

  const layoutToggle = (
    <Segmented
      aria-label="Ledger layout"
      value={layout}
      onChange={(next) => {
        setLayout(next);
        scrollTo(next === 'day' ? 'timeline' : 'transactions');
      }}
      options={[
        { value: 'list', label: 'List' },
        { value: 'day', label: 'By day' },
      ]}
    />
  );

  return (
    <>
      <CashInHand />
      <div className="animate-fade-in">
        <Suspense fallback={<SectionSkeleton label="ledger" />}>
          {layout === 'day' ? (
            <div id="timeline">
              <TimelineSection layoutToggle={layoutToggle} />
            </div>
          ) : (
            <TransactionsSection layoutToggle={layoutToggle} />
          )}
        </Suspense>
      </div>
    </>
  );
}
function CashInHand() {
  const { user } = useAuth();
  const accounts = useAccounts();
  const cashAccount = (accounts.data ?? []).find(
    (account) => account.is_active && account.account_type === 'cash',
  );
  const cashPocket = useCashPocketBalance(cashAccount?.id);
  if (!cashAccount) return null;
  const currency = cashPocket.data?.currency ?? user?.currency;

  return (
    <Disclosure
      variant="panel"
      className="sm:max-w-md"
      summary="Cash in hand"
      meta={
        <span className="tabular-nums">
          {cashPocket.isLoading
            ? 'Loading…'
            : cashPocket.data
              ? formatCurrency(cashPocket.data.balance, currency)
              : 'Unavailable'}
        </span>
      }
    >
      <KeyValueList
        aria-label="Cash in hand"
        items={[
          {
            key: 'in',
            label: 'ATM and transfers in',
            value: formatCurrency(cashPocket.data?.transfers_in, currency),
          },
          {
            key: 'spend',
            label: 'Cash spend',
            value: formatCurrency(cashPocket.data?.cash_spend, currency),
          },
          { key: 'asof', label: 'As of', value: formatDate(cashPocket.data?.as_of) },
        ]}
      />
      <p className="mt-2 text-sm text-muted-foreground">
        ATM withdrawals are transfers into this pocket, not spend.
      </p>
    </Disclosure>
  );
}
