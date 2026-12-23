import { useEffect } from 'react';
import { useDashboardUi } from './DashboardUiContext';
import type { WorkspaceId } from './workspaceNavigation';

export const GO_TO_KEYS: Record<string, WorkspaceId> = {
  t: 'today',
  a: 'activity',
  p: 'plan',
  i: 'insights',
  s: 'data',
};

const SEQUENCE_TIMEOUT_MS = 1200;

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
    target.closest('[role="dialog"],[role="menu"],[role="listbox"]') !== null
  );
}

/**
 * Single-key shortcuts that never fire while typing or inside overlays:
 * `g` + letter to change destination, `n` quick add, `/` search, `?` help.
 */
export function useGlobalShortcuts() {
  const { openWorkspace, setQuickAddOpen, setCommandOpen, setShortcutsOpen } = useDashboardUi();

  useEffect(() => {
    let pendingGo = 0;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;

      const key = event.key.toLowerCase();
      if (pendingGo && Date.now() - pendingGo < SEQUENCE_TIMEOUT_MS) {
        pendingGo = 0;
        const workspace = GO_TO_KEYS[key];
        if (workspace) {
          event.preventDefault();
          openWorkspace(workspace);
        }
        return;
      }
      pendingGo = 0;

      if (event.key === '?') {
        event.preventDefault();
        setShortcutsOpen(true);
      } else if (event.key === '/') {
        event.preventDefault();
        setCommandOpen(true);
      } else if (key === 'n' && !event.shiftKey) {
        event.preventDefault();
        setQuickAddOpen(true);
      } else if (key === 'g' && !event.shiftKey) {
        pendingGo = Date.now();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [openWorkspace, setCommandOpen, setQuickAddOpen, setShortcutsOpen]);
}
