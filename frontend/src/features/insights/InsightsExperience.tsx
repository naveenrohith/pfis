import { Suspense } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useDashboardUi } from '@/app/DashboardUiContext';
import { WorkspaceHeader } from '@/components/system/WorkspaceHeader';
import { Button } from '@/components/ui/Button';
import { lazyWithRetry } from '@/lib/lazyWithRetry';

const InsightsSection = lazyWithRetry(
  () =>
    import('@/features/insights/InsightsSection').then((module) => ({
      default: module.InsightsSection,
    })),
  'insights-overview',
);
const CategoryIntelligenceSection = lazyWithRetry(
  () =>
    import('@/features/categories/CategoryIntelligenceSection').then((module) => ({
      default: module.CategoryIntelligenceSection,
    })),
  'insights-categories',
);
const MerchantIntelligenceSection = lazyWithRetry(
  () =>
    import('@/features/merchants/MerchantIntelligenceSection').then((module) => ({
      default: module.MerchantIntelligenceSection,
    })),
  'insights-merchants',
);

type InsightsView = 'insights' | 'categories' | 'merchants';

export function InsightsExperience() {
  const { activeSection, scrollTo } = useDashboardUi();
  const view: InsightsView =
    activeSection === 'categories' || activeSection === 'merchants' ? activeSection : 'insights';

  return (
    <div id={view} className="scroll-mt-28 space-y-5">
      <WorkspaceHeader
        title="Insights"
        views={[
          { id: 'insights', label: 'Drivers' },
          { id: 'categories', label: 'Categories' },
          { id: 'merchants', label: 'Merchants' },
        ]}
        action={
          <Button variant="outline" onClick={() => scrollTo('transactions', 'push')}>
            Open ledger <ArrowUpRight className="h-4 w-4" />
          </Button>
        }
      />

      <div className="animate-fade-in">
        <Suspense fallback={<InsightsSkeleton label={view} />}>
          {view === 'insights' ? <InsightsSection embedded /> : null}
          {view === 'categories' ? <CategoryIntelligenceSection embedded /> : null}
          {view === 'merchants' ? <MerchantIntelligenceSection embedded /> : null}
        </Suspense>
      </div>
    </div>
  );
}

function InsightsSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={`Loading ${label}`}
      className="h-96 animate-soft-pulse rounded-xl bg-muted"
    />
  );
}
