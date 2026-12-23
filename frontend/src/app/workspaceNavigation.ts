export type WorkspaceId = 'today' | 'activity' | 'plan' | 'insights' | 'data';

export type DashboardSectionId =
  | 'overview'
  | 'recommendations'
  | 'guidance'
  | 'timeline'
  | 'insights'
  | 'analytics'
  | 'budgets'
  | 'networth'
  | 'cash-plan'
  | 'liabilities'
  | 'cards'
  | 'obligations'
  | 'household'
  | 'categories'
  | 'merchants'
  | 'review'
  | 'transactions'
  | 'inbox'
  | 'statements'
  | 'pipeline'
  | 'settings'
  | 'privacy';

/**
 * How a view relates to time:
 * - `month`: scoped to the selected financial month (period stepper shown)
 * - `as-of`: a current position (shows "as of" instead of a period stepper)
 * - `none`: not time-scoped (settings and connections)
 */
export type ViewPeriodScope = 'month' | 'as-of' | 'none';

export interface WorkspaceView {
  id: DashboardSectionId;
  label: string;
  period: ViewPeriodScope;
}

/** @deprecated alias kept for existing imports; prefer WorkspaceView. */
export type WorkspaceSection = WorkspaceView;

export interface WorkspaceDefinition {
  id: WorkspaceId;
  label: string;
  shortLabel: string;
  description: string;
  sections: WorkspaceView[];
}

/**
 * Single source of truth for PFIS navigation: five destinations, each with at
 * most five views. Sidebar, page headers, mobile view tabs and the command
 * palette all read from here. Section ids stay stable so bookmarks and API
 * action targets keep working; retired views resolve through SECTION_ALIASES.
 */
export const WORKSPACES: WorkspaceDefinition[] = [
  {
    id: 'today',
    label: 'Today',
    shortLabel: 'Today',
    description: 'Am I okay this month, and what should I do next?',
    sections: [{ id: 'overview', label: 'Today', period: 'month' }],
  },
  {
    id: 'activity',
    label: 'Activity',
    shortLabel: 'Activity',
    description: 'What happened to my money?',
    sections: [
      { id: 'transactions', label: 'Transactions', period: 'month' },
      { id: 'review', label: 'Review', period: 'month' },
    ],
  },
  {
    id: 'plan',
    label: 'Plan',
    shortLabel: 'Plan',
    description: 'What can I safely do next?',
    sections: [
      { id: 'cash-plan', label: 'Safe to spend', period: 'as-of' },
      { id: 'budgets', label: 'Budgets', period: 'month' },
      { id: 'networth', label: 'Accounts', period: 'as-of' },
      { id: 'cards', label: 'Cards', period: 'as-of' },
      { id: 'obligations', label: 'Commitments', period: 'as-of' },
    ],
  },
  {
    id: 'insights',
    label: 'Insights',
    shortLabel: 'Insights',
    description: 'Why did it change?',
    sections: [
      { id: 'insights', label: 'Drivers', period: 'month' },
      { id: 'categories', label: 'Categories', period: 'month' },
      { id: 'merchants', label: 'Merchants', period: 'month' },
    ],
  },
  {
    id: 'data',
    label: 'Settings',
    shortLabel: 'Settings',
    description: 'Are my sources right, and how is my data handled?',
    sections: [
      { id: 'inbox', label: 'Connections', period: 'none' },
      { id: 'statements', label: 'Statements', period: 'none' },
      { id: 'settings', label: 'Preferences', period: 'none' },
      { id: 'privacy', label: 'Privacy & data', period: 'none' },
      { id: 'pipeline', label: 'Advanced', period: 'none' },
    ],
  },
];

/**
 * Retired views that now live inside another view. The alias id is kept as an
 * in-page anchor in the target view so deep links land on the right content.
 */
export const SECTION_ALIASES: Readonly<Partial<Record<DashboardSectionId, DashboardSectionId>>> = {
  recommendations: 'overview',
  guidance: 'insights',
  timeline: 'transactions',
  analytics: 'cash-plan',
  liabilities: 'networth',
  household: 'obligations',
};

export const DEFAULT_WORKSPACE: WorkspaceId = 'today';

/** Labels for alias anchors so search can jump straight to them. */
export const ALIAS_LABELS: Readonly<Partial<Record<DashboardSectionId, string>>> = {
  recommendations: 'Action history',
  guidance: 'Why it changed',
  timeline: 'Transactions by day',
  analytics: 'Forecast',
  liabilities: 'What you owe',
  household: 'Shared costs',
};

export interface NavigationTarget {
  /** Section to open, or the destination itself when `workspace` is set. */
  id: string;
  workspace?: WorkspaceId;
  /** "Destination › View" as shown in search results. */
  trail: string;
  hint?: string;
  keywords: string;
}

/** Every destination, view and alias anchor, in navigation order. */
export function navigationTargets(): NavigationTarget[] {
  const aliasesByHost = new Map<DashboardSectionId, DashboardSectionId[]>();
  for (const [alias, host] of Object.entries(SECTION_ALIASES) as Array<
    [DashboardSectionId, DashboardSectionId]
  >) {
    aliasesByHost.set(host, [...(aliasesByHost.get(host) ?? []), alias]);
  }
  return WORKSPACES.flatMap((workspace) => {
    const targets: NavigationTarget[] = [
      {
        id: workspace.id,
        workspace: workspace.id,
        trail: workspace.label,
        hint: workspace.description,
        keywords: workspace.description,
      },
    ];
    for (const view of workspace.sections) {
      if (workspace.sections.length > 1) {
        targets.push({
          id: view.id,
          trail: `${workspace.label} › ${view.label}`,
          keywords: view.id,
        });
      }
      for (const alias of aliasesByHost.get(view.id) ?? []) {
        const label = ALIAS_LABELS[alias] ?? alias;
        targets.push({
          id: alias,
          trail:
            workspace.sections.length > 1
              ? `${workspace.label} › ${view.label} › ${label}`
              : `${workspace.label} › ${label}`,
          keywords: alias,
        });
      }
    }
    return targets;
  });
}

const viewToWorkspace = new Map<DashboardSectionId, WorkspaceId>(
  WORKSPACES.flatMap((workspace) =>
    workspace.sections.map((section) => [section.id, workspace.id] as const),
  ),
);

const viewById = new Map<DashboardSectionId, WorkspaceView>(
  WORKSPACES.flatMap((workspace) => workspace.sections.map((view) => [view.id, view] as const)),
);

const legacyWorkspaceAliases: Record<string, WorkspaceId> = {
  home: 'today',
  understand: 'insights',
  act: 'activity',
  system: 'data',
};

export function dashboardSection(sectionId: string): DashboardSectionId | null {
  return viewToWorkspace.has(sectionId as DashboardSectionId) ||
    sectionId in SECTION_ALIASES
    ? (sectionId as DashboardSectionId)
    : null;
}

/** Canonical view that renders a section (aliases resolve to their host view). */
export function viewForSection(sectionId: string): DashboardSectionId | null {
  const section = dashboardSection(sectionId);
  if (!section) return null;
  return SECTION_ALIASES[section] ?? section;
}

export function workspaceForSection(sectionId: string): WorkspaceId | null {
  const view = viewForSection(sectionId);
  return view ? (viewToWorkspace.get(view) ?? null) : null;
}

export function viewDefinition(sectionId: string): WorkspaceView | null {
  const view = viewForSection(sectionId);
  return view ? (viewById.get(view) ?? null) : null;
}

export function workspaceDefinition(workspaceId: WorkspaceId): WorkspaceDefinition {
  return WORKSPACES.find((workspace) => workspace.id === workspaceId) ?? WORKSPACES[0]!;
}

export function dashboardWorkspace(workspaceId: string): WorkspaceId | null {
  if (WORKSPACES.some((workspace) => workspace.id === workspaceId)) {
    return workspaceId as WorkspaceId;
  }
  return legacyWorkspaceAliases[workspaceId] ?? null;
}

export function firstSectionForWorkspace(workspaceId: WorkspaceId): DashboardSectionId {
  return workspaceDefinition(workspaceId).sections[0]?.id ?? 'overview';
}

export function sectionFromHash(hash: string): DashboardSectionId | null {
  try {
    const target = decodeURIComponent(hash.replace(/^#/, ''));
    const section = dashboardSection(target);
    if (section) return section;
    const workspace = dashboardWorkspace(target);
    return workspace ? firstSectionForWorkspace(workspace) : null;
  } catch {
    return null;
  }
}

/** Plain left clicks navigate in-app; modified clicks keep native link behaviour. */
export function isPlainClick(event: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}) {
  return !(event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
}