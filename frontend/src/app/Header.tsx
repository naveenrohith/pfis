import { Suspense, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/features/auth/AuthContext';
import { useWorkspace } from '@/features/workspace/WorkspaceContext';
import { monthLabel } from '@/lib/format';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { cn } from '@/lib/utils';
import { AccountAvatar } from './AccountAvatar';
import { AttentionBell } from './AttentionBell';
import { useDashboardUi } from './DashboardUiContext';
import { ViewLinks } from './ViewNav';
import { viewDefinition, workspaceDefinition, type ViewPeriodScope } from './workspaceNavigation';

const GlobalSearch = lazyWithRetry(
  () =>
    import('@/features/search/GlobalSearch').then((module) => ({ default: module.GlobalSearch })),
  'global-search',
);
const AccountMenu = lazyWithRetry(
  () => import('./AccountMenu').then((module) => ({ default: module.AccountMenu })),
  'account-menu',
);
const AttentionCenter = lazyWithRetry(
  () => import('./AttentionCenter').then((module) => ({ default: module.AttentionCenter })),
  'attention-center',
);

/**
 * The single top bar: where am I (destination › view), which period, and the
 * global tools (quick add, search, attention, account). Below 1024px a second
 * row carries the destination's view tabs and the period control; below 640px the
 * period gets its own row so the tabs keep their full labels. The measured height is
 * published as `--topbar-height` for sticky offsets and scroll padding.
 */
export function Header() {
  const { session } = useAuth();
  const { activeSection, activeWorkspace, setCommandOpen, setQuickAddOpen } = useDashboardUi();
  const workspace = workspaceDefinition(activeWorkspace);
  const view = viewDefinition(activeSection) ?? workspace.sections[0]!;
  const multiView = workspace.sections.length > 1;
  const period: ViewPeriodScope = view.period;
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const header = headerRef.current;
    if (!header || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      root.style.setProperty('--topbar-height', `${header.offsetHeight}px`);
    });
    observer.observe(header);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--topbar-height');
    };
  }, []);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85"
    >
      <div
        className={cn(
          'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 px-3 [grid-template-areas:"title_actions"_"sub_sub"_"period_period"] sm:px-6 sm:[grid-template-areas:"title_actions"_"sub_period"]',
          'lg:h-16 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-x-6 lg:px-8 lg:[grid-template-areas:"title_period_actions"]',
        )}
      >
        <div className="flex h-14 min-w-0 items-center gap-2 [grid-area:title] lg:h-auto">
          {multiView ? (
            <>
              <span className="hidden shrink-0 text-sm text-muted-foreground sm:inline">
                {workspace.label}
              </span>
              <span
                aria-hidden="true"
                className="hidden text-sm text-muted-foreground/60 sm:inline"
              >
                /
              </span>
            </>
          ) : null}
          <h1 className="truncate text-lg font-semibold tracking-tight">
            {multiView ? view.label : workspace.label}
          </h1>
        </div>

        <div className="flex items-center justify-end [grid-area:actions] sm:gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Quick add activity"
            onClick={() => setQuickAddOpen(true)}
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
          </Button>
          <Suspense fallback={null}>
            <GlobalSearch triggerClassName="hidden lg:inline-flex" />
          </Suspense>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setCommandOpen(true)}
            aria-label="Search or act"
          >
            <Search className="h-[18px] w-[18px]" aria-hidden="true" />
          </Button>
          <Suspense fallback={<AttentionBell />}>
            <AttentionCenter />
          </Suspense>
          {session?.mode === 'demo' ? (
            <Badge variant="info" className="hidden sm:inline-flex" title="Seeded sample data">
              Demo
            </Badge>
          ) : null}
          <Suspense fallback={<AccountAvatar />}>
            <AccountMenu />
          </Suspense>
        </div>

        {multiView ? (
          <ViewLinks
            workspaceId={activeWorkspace}
            orientation="horizontal"
            className={cn(
              'min-w-0 lg:hidden',
              period === 'none' ? '[grid-column:1/-1] [grid-row:2]' : '[grid-area:sub]',
            )}
          />
        ) : null}

        {period !== 'none' ? (
          <div
            className={cn(
              'flex min-h-11 items-center lg:justify-self-start lg:[grid-area:period]',
              multiView
                ? 'justify-self-start [grid-area:period] max-sm:min-h-10 sm:justify-self-end'
                : '[grid-area:sub]',
              multiView && period === 'month' && 'max-sm:-ml-2',
            )}
          >
            {period === 'month' ? <PeriodStepper /> : <AsOfToday />}
          </div>
        ) : null}
      </div>
    </header>
  );
}

function PeriodStepper() {
  const { month, year, isCurrentMonth, goPrev, goNext, goToday } = useWorkspace();
  const shortLabel = new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(
    new Date(year, month - 1, 1),
  );
  return (
    <div role="group" aria-label="Period" className="flex items-center">
      <Button variant="ghost" size="icon" onClick={goPrev} aria-label="Previous month">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </Button>
      <button
        type="button"
        onClick={goToday}
        disabled={isCurrentMonth}
        className="focus-ring min-h-11 whitespace-nowrap rounded-lg px-2 text-sm font-medium tabular-nums enabled:hover:bg-muted disabled:cursor-default"
        aria-label={
          isCurrentMonth
            ? `${monthLabel(month, year)}, current month`
            : `${monthLabel(month, year)}. Go to current month`
        }
      >
        <span className="hidden sm:inline">{monthLabel(month, year)}</span>
        <span className="sm:hidden">{shortLabel}</span>
      </button>
      <Button
        variant="ghost"
        size="icon"
        onClick={goNext}
        disabled={isCurrentMonth}
        aria-label="Next month"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Button>
      {!isCurrentMonth ? (
        <button
          type="button"
          onClick={goToday}
          className="focus-ring ml-1 hidden min-h-9 rounded-md px-2 text-xs font-medium text-primary hover:underline sm:inline-flex sm:items-center"
        >
          Back to current
        </button>
      ) : null}
    </div>
  );
}

function AsOfToday() {
  const today = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(
    new Date(),
  );
  return <p className="whitespace-nowrap text-sm text-muted-foreground">As of today, {today}</p>;
}
