import { useTransactions } from '@/features/workspace/queries';
import { cn } from '@/lib/utils';
import { useDashboardUi } from './DashboardUiContext';
import {
  isPlainClick,
  viewForSection,
  workspaceDefinition,
  type DashboardSectionId,
  type WorkspaceId,
} from './workspaceNavigation';

type ViewLinksProps = {
  workspaceId: WorkspaceId;
  orientation: 'vertical' | 'horizontal';
  className?: string;
};

/**
 * The views of one destination as links. Rendered vertically under the active
 * destination in the desktop sidebar and as horizontal tabs below the top bar
 * on smaller screens, so both share labels, counts and active state.
 */
export function ViewLinks(props: ViewLinksProps) {
  return props.workspaceId === 'activity' ? (
    <ActivityViewLinks {...props} />
  ) : (
    <ViewLinkList {...props} counts={{}} />
  );
}

function ActivityViewLinks(props: ViewLinksProps) {
  const transactions = useTransactions();
  const review = (transactions.data ?? []).filter((item) => !item.reviewed_flag).length;
  return <ViewLinkList {...props} counts={{ review }} />;
}

function ViewLinkList({
  workspaceId,
  orientation,
  className,
  counts,
}: ViewLinksProps & { counts: Partial<Record<DashboardSectionId, number>> }) {
  const { activeSection, scrollTo } = useDashboardUi();
  const workspace = workspaceDefinition(workspaceId);
  const activeView = viewForSection(activeSection);

  if (workspace.sections.length < 2) return null;

  const countFor = (id: DashboardSectionId) => counts[id] ?? 0;

  return (
    <nav
      aria-label={`${workspace.label} views`}
      className={cn(
        orientation === 'vertical'
          ? 'ml-[1.375rem] mt-1 border-l border-border pl-2'
          : '-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
    >
      <ul className={cn(orientation === 'vertical' ? 'space-y-0.5' : 'flex gap-1')}>
        {workspace.sections.map((view) => {
          const active = view.id === activeView;
          const count = countFor(view.id);
          const label = count ? `${view.label} (${count})` : view.label;
          return (
            <li key={view.id} className="shrink-0">
              <a
                href={`#${view.id}`}
                aria-current={active ? 'page' : undefined}
                aria-label={label}
                onClick={(event) => {
                  if (!isPlainClick(event)) return;
                  event.preventDefault();
                  scrollTo(view.id, 'push');
                }}
                className={cn(
                  'focus-ring flex items-center gap-2 whitespace-nowrap text-sm transition-colors',
                  orientation === 'vertical'
                    ? 'min-h-9 rounded-md px-2.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                    : 'min-h-11 border-b-2 border-transparent px-3 text-muted-foreground hover:text-foreground',
                  active &&
                    (orientation === 'vertical'
                      ? 'bg-muted font-medium text-foreground'
                      : 'border-primary font-medium text-foreground'),
                )}
              >
                <span aria-hidden="true">{view.label}</span>
                {count ? (
                  <span
                    aria-hidden="true"
                    className="ml-auto min-w-5 rounded-full bg-primary/10 px-1.5 text-center text-xs font-medium tabular-nums text-primary"
                  >
                    {count}
                  </span>
                ) : null}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
