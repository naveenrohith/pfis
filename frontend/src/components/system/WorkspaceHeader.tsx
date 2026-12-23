import type { ReactNode } from 'react';
import { useDashboardUi } from '@/app/DashboardUiContext';
import type { DashboardSectionId } from '@/app/workspaceNavigation';
import { cn } from '@/lib/utils';

interface WorkspaceHeaderProps {
  title: string;
  views: readonly { id: DashboardSectionId; label: string }[];
  action?: ReactNode;
}

export function WorkspaceHeader({ title, views, action }: WorkspaceHeaderProps) {
  const { activeSection, scrollTo } = useDashboardUi();
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-border pb-3">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
      <nav aria-label={`${title} views`} className="flex max-w-full flex-wrap gap-1">
        {views.map(({ id, label }) => (
          <a
            key={id}
            href={`#${id}`}
            aria-current={activeSection === id ? 'page' : undefined}
            onClick={(event) => {
              if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
                return;
              event.preventDefault();
              scrollTo(id, 'push');
            }}
            className={cn(
              'focus-ring inline-flex min-h-11 items-center rounded-lg px-2.5 text-sm font-bold transition-colors',
              activeSection === id
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {label}
          </a>
        ))}
      </nav>
      {action}
    </div>
  );
}
