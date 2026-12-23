import { Activity, House, LineChart, Plus, Settings, Target } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDashboardUi } from './DashboardUiContext';
import { ViewLinks } from './ViewNav';
import {
  firstSectionForWorkspace,
  isPlainClick,
  WORKSPACES,
  type WorkspaceId,
} from './workspaceNavigation';

const NAV_ICONS = {
  today: House,
  activity: Activity,
  plan: Target,
  insights: LineChart,
  data: Settings,
} satisfies Record<WorkspaceId, typeof House>;

/**
 * Primary navigation. Bottom bar below 768px, icon rail at 768–1023px, and a
 * labelled sidebar from 1024px that lists the active destination's views.
 */
export function SectionNav() {
  const { activeWorkspace, openWorkspace, setQuickAddOpen } = useDashboardUi();

  return (
    <aside
      data-testid="workspace-rail"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:sticky md:inset-x-auto md:bottom-auto md:top-0 md:flex md:h-screen md:w-[72px] md:flex-col md:border-r md:border-t-0 md:bg-background md:px-2 md:py-3 lg:w-60 lg:px-3"
    >
      <div className="hidden h-11 items-center md:flex md:justify-center lg:justify-start lg:px-2.5">
        <a
          href="#overview"
          onClick={(event) => {
            if (!isPlainClick(event)) return;
            event.preventDefault();
            openWorkspace('today');
          }}
          className="focus-ring flex h-10 items-center gap-2.5 rounded-lg"
          aria-label="PFIS Today"
        >
          <span
            aria-hidden="true"
            className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground"
          >
            P
          </span>
          <span aria-hidden="true" className="hidden text-base font-semibold tracking-tight lg:inline">
            PFIS
          </span>
        </a>
      </div>

      <nav
        aria-label="Primary financial destinations"
        className="md:mt-6 md:flex-1 md:overflow-y-auto"
      >
        <ul className="grid grid-cols-5 md:flex md:flex-col md:gap-1">
          {WORKSPACES.map((workspace) => {
            const Icon = NAV_ICONS[workspace.id];
            const active = workspace.id === activeWorkspace;
            return (
              <li key={workspace.id} className="min-w-0">
                <a
                  href={`#${firstSectionForWorkspace(workspace.id)}`}
                  onClick={(event) => {
                    if (!isPlainClick(event)) return;
                    event.preventDefault();
                    openWorkspace(workspace.id);
                  }}
                  className={cn(
                    'focus-ring relative flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 text-xs text-muted-foreground transition-colors duration-[120ms] hover:text-foreground md:min-h-12 md:hover:bg-muted lg:min-h-10 lg:flex-row lg:justify-start lg:gap-3 lg:px-2.5 lg:text-sm',
                    active && 'font-medium text-primary md:bg-muted md:text-foreground',
                  )}
                  aria-current={active ? 'page' : undefined}
                  aria-label={workspace.label}
                  title={workspace.label}
                >
                  <Icon
                    className={cn('h-5 w-5 shrink-0 lg:h-[18px] lg:w-[18px]', active && 'md:text-primary')}
                    aria-hidden="true"
                  />
                  <span className="truncate md:sr-only lg:not-sr-only">{workspace.shortLabel}</span>
                </a>
                {active ? (
                  <ViewLinks
                    workspaceId={workspace.id}
                    orientation="vertical"
                    className="hidden lg:block"
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      </nav>

      <button
        type="button"
        onClick={() => setQuickAddOpen(true)}
        className="focus-ring hidden h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-primary-foreground transition-colors duration-[120ms] hover:bg-primary/90 md:flex"
        aria-label="Quick add activity"
        title="Quick add activity"
      >
        <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="hidden lg:inline">Quick add</span>
      </button>
    </aside>
  );
}
