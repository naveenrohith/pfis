import { Dialog } from '@/components/ui/Dialog';
import { GO_TO_KEYS } from './useGlobalShortcuts';
import { workspaceDefinition } from './workspaceNavigation';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

const GENERAL: Array<{ keys: string[]; label: string }> = [
  { keys: [isMac ? '⌘' : 'Ctrl', 'K'], label: 'Search or run a command' },
  { keys: ['/'], label: 'Search' },
  { keys: ['N'], label: 'Quick add a transaction' },
  { keys: ['?'], label: 'Show keyboard shortcuts' },
];

function Keys({ keys }: { keys: string[] }) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      {keys.map((key, index) => (
        <kbd
          key={`${key}-${index}`}
          className="min-w-6 rounded-md border border-border bg-muted px-1.5 py-0.5 text-center font-sans text-xs font-medium"
        >
          {key}
        </kbd>
      ))}
    </span>
  );
}

function ShortcutRows({ rows }: { rows: Array<{ keys: string[]; label: string }> }) {
  return (
    <dl className="divide-y divide-border">
      {rows.map((row) => (
        <div key={row.label} className="flex min-h-10 items-center justify-between gap-4 py-1.5">
          <dt className="text-sm">{row.label}</dt>
          <dd>
            <Keys keys={row.keys} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const goTo = Object.entries(GO_TO_KEYS).map(([key, workspace]) => ({
    keys: ['G', key.toUpperCase()],
    label: `Go to ${workspaceDefinition(workspace).label}`,
  }));
  return (
    <Dialog open={open} onClose={onClose} title="Keyboard shortcuts" size="sm">
      <div className="space-y-5">
        <ShortcutRows rows={GENERAL} />
        <section aria-labelledby="shortcuts-navigate">
          <h3 id="shortcuts-navigate" className="mb-1 text-sm font-medium text-muted-foreground">
            Navigate
          </h3>
          <ShortcutRows rows={goTo} />
        </section>
      </div>
    </Dialog>
  );
}
