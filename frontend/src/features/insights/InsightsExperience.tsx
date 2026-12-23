import { Suspense } from 'react';
import { useDashboardUi } from '@/app/DashboardUiContext';
import { viewForSection } from '@/app/workspaceNavigation';
import { SectionSkeleton } from '@/components/ui/Skeleton';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { WhyItChangedPanel } from './WhyItChangedPanel';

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

export function InsightsExperience() {
  const { activeSection } = useDashboardUi();
  const resolved = viewForSection(activeSection);
  const view =
    resolved === 'categories' || resolved === 'merchants' ? resolved : ('insights' as const);

  return (
    <div id={view} className="space-y-8">
      {view === 'insights' ? <WhyItChangedPanel /> : null}
      <div className="animate-fade-in">
        <Suspense fallback={<SectionSkeleton label={view} />}>
          {view === 'insights' ? <InsightsSection embedded /> : null}
          {view === 'categories' ? <CategoryIntelligenceSection embedded /> : null}
          {view === 'merchants' ? <MerchantIntelligenceSection embedded /> : null}
        </Suspense>
      </div>
    </div>
  );
}
