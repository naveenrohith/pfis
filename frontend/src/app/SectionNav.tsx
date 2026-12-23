import { Activity, Database, House, LineChart, Plus, Target } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDashboardUi } from './DashboardUiContext';
import { firstSectionForWorkspace, WORKSPACES, type WorkspaceId } from './workspaceNavigation';

const NAV_ICONS = {
  today: House,
  activity: Activity,
  plan: Target,
  insights: LineChart,
  data: Database,
} satisfies Record<WorkspaceId, typeof House>;

export function SectionNav() {
  const { activeWorkspace, openWorkspace, setQuickAddOpen } = useDashboardUi();

  return (
    <aside
      data-testid="workspace-rail"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:sticky md:inset-x-auto md:bottom-auto md:top-0 md:flex md:h-screen md:w-24 md:flex-col md:border-r md:border-t-0 md:bg-secondary/55 md:p-2 lg:w-48 lg:p-4"
    >
      <div className="hidden h-14 items-center justify-center md:flex lg:justify-start lg:px-3">
        <button
          type="button"
          onClick={() => openWorkspace('today')}
          className="focus-ring grid h-11 place-items-center rounded-lg text-xl font-extrabold tracking-tight text-primary"
          aria-label="PFIS Today"
        >
          PFIS
        </button>
      </div>

      <div className="grid grid-cols-1 md:contents">
        <nav
          aria-label="Primary financial destinations"
          className="grid min-w-0 grid-cols-5 md:mt-6 md:flex md:flex-1 md:flex-col md:gap-2"
        >
          {WORKSPACES.map((workspace) => {
            const Icon = NAV_ICONS[workspace.id];
            const active = workspace.id === activeWorkspace;
            return (
              <a
                href={`#${firstSectionForWorkspace(workspace.id)}`}
                key={workspace.id}
                onClick={(event) => {
                  if (
                    event.button ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                  )
                    return;
                  event.preventDefault();
                  openWorkspace(workspace.id);
                }}
                className={cn(
                  'focus-ring group relative flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 text-xs font-bold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:min-h-14 lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm',
                  active && 'bg-primary/10 text-primary',
                )}
                aria-current={active ? 'page' : undefined}
                aria-label={workspace.label}
                title={workspace.label}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate">{workspace.shortLabel}</span>
                {active ? (
                  <span className="absolute left-0 hidden h-5 w-0.5 rounded-full bg-primary md:block" />
                ) : null}
              </a>
            );
          })}
        </nav>
      </div>

      <button
        type="button"
        onClick={() => setQuickAddOpen(true)}
        className="focus-ring hidden h-14 w-full place-items-center rounded-lg bg-primary text-primary-foreground shadow-lift md:static md:mt-3 md:flex md:items-center md:justify-center md:gap-2"
        aria-label="Quick add activity"
        title="Quick add activity"
      >
        <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="hidden text-sm font-bold lg:inline">Quick add</span>
      </button>
    </aside>
  );
}
