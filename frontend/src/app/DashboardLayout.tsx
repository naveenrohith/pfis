import { Suspense } from 'react';
import { Header } from './Header';
import { SectionNav } from './SectionNav';
import { DashboardUiProvider, useDashboardUi } from './DashboardUiContext';
import { TodayExperience } from '@/features/today/TodayExperience';
import { useDashboardPreferences } from '@/features/workspace/queries';
import { cn } from '@/lib/utils';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { WorkspaceErrorBoundary } from '@/components/WorkspaceErrorBoundary';
import { SectionSkeleton } from '@/components/ui/Skeleton';
import { useGlobalShortcuts } from './useGlobalShortcuts';
import { workspaceDefinition } from './workspaceNavigation';

const QuickAddDialog = lazyWithRetry(
  () =>
    import('@/features/transactions/QuickAddDialog').then((module) => ({
      default: module.QuickAddDialog,
    })),
  'quick-add',
);
const ActivityExperience = lazyWithRetry(
  () =>
    import('@/features/activity/ActivityExperience').then((module) => ({
      default: module.ActivityExperience,
    })),
  'activity',
);
const PlanExperience = lazyWithRetry(
  () =>
    import('@/features/plan/PlanExperience').then((module) => ({
      default: module.PlanExperience,
    })),
  'plan',
);
const InsightsExperience = lazyWithRetry(
  () =>
    import('@/features/insights/InsightsExperience').then((module) => ({
      default: module.InsightsExperience,
    })),
  'insights',
);
const DataExperience = lazyWithRetry(
  () =>
    import('@/features/data/DataExperience').then((module) => ({
      default: module.DataExperience,
    })),
  'data',
);
const CustomizeDashboardDialog = lazyWithRetry(
  () =>
    import('@/features/personalization/CustomizeDashboardDialog').then((module) => ({
      default: module.CustomizeDashboardDialog,
    })),
  'customize',
);
const ShortcutsDialog = lazyWithRetry(
  () => import('./ShortcutsDialog').then((module) => ({ default: module.ShortcutsDialog })),
  'shortcuts',
);

function DashboardWorkspace() {
  const {
    activeWorkspace,
    quickAddOpen,
    setQuickAddOpen,
    customizeOpen,
    setCustomizeOpen,
    shortcutsOpen,
    setShortcutsOpen,
  } = useDashboardUi();
  const preferences = useDashboardPreferences();
  useGlobalShortcuts();

  return (
    <div
      className={cn(
        'grid min-h-screen bg-background md:grid-cols-[72px_minmax(0,1fr)] lg:grid-cols-[240px_minmax(0,1fr)]',
        preferences.data?.density === 'compact' && 'dashboard-compact',
      )}
    >
      <a
        href="#workspace-content"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to workspace content
      </a>
      <SectionNav />
      <div className="min-w-0 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-0">
        <Header />
        <main
          id="workspace-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1200px] px-4 py-5 outline-none sm:px-6 lg:px-8 lg:py-8"
        >
          <WorkspaceErrorBoundary>
            {activeWorkspace === 'today' ? (
              <section id="overview" className="animate-fade-in">
                <TodayExperience />
              </section>
            ) : (
              <Suspense
                fallback={
                  <SectionSkeleton
                    label={workspaceDefinition(activeWorkspace).label}
                    rows={6}
                  />
                }
              >
                {activeWorkspace === 'activity' ? <ActivityExperience /> : null}
                {activeWorkspace === 'plan' ? <PlanExperience /> : null}
                {activeWorkspace === 'insights' ? <InsightsExperience /> : null}
                {activeWorkspace === 'data' ? <DataExperience /> : null}
              </Suspense>
            )}
          </WorkspaceErrorBoundary>
        </main>
      </div>
      <Suspense fallback={null}>
        {quickAddOpen ? <QuickAddDialog open onClose={() => setQuickAddOpen(false)} /> : null}
        {customizeOpen ? (
          <CustomizeDashboardDialog open onClose={() => setCustomizeOpen(false)} />
        ) : null}
        {shortcutsOpen ? <ShortcutsDialog open onClose={() => setShortcutsOpen(false)} /> : null}
      </Suspense>
    </div>
  );
}

export function DashboardLayout() {
  return (
    <DashboardUiProvider>
      <DashboardWorkspace />
    </DashboardUiProvider>
  );
}
