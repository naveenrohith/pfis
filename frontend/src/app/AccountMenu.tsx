import { Keyboard, LogOut, Moon, RefreshCw, Settings2, SlidersHorizontal, Sun } from 'lucide-react';
import {
  MenuContent,
  MenuItem,
  MenuLinkItem,
  MenuRoot,
  MenuSeparator,
  MenuTrigger,
} from '@/components/ui/Menu';
import { useTheme } from '@/components/theme/ThemeProvider';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthContext';
import { useSync } from '@/features/workspace/SyncContext';
import { formatCountdown } from '@/lib/format';
import { useDashboardUi } from './DashboardUiContext';
import { AccountAvatar } from './AccountAvatar';
import { isPlainClick } from './workspaceNavigation';

/** Account and app-level overflow: appearance, sync, customisation, settings, sign out. */
export function AccountMenu() {
  const { user, session, logout } = useAuth();
  const { notify } = useToast();
  const { theme, toggleTheme } = useTheme();
  const { running, runSync } = useSync();
  const { scrollTo, setCustomizeOpen, setShortcutsOpen } = useDashboardUi();
  const countdown =
    session?.mode === 'demo' ? 'Demo workspace' : formatCountdown(session?.expiresAt ?? null);

  const handleLogout = async () => {
    if (!(await logout())) {
      notify('PFIS could not sign you out. Check your connection and try again.', 'error');
    }
  };

  return (
    <MenuRoot>
      <MenuTrigger render={<AccountAvatar />} />
      <MenuContent aria-label="Account" className="w-64">
        <div className="px-2.5 py-2">
          <p className="truncate text-sm font-medium">{user?.name || user?.email}</p>
          {countdown ? <p className="mt-0.5 text-xs text-muted-foreground">{countdown}</p> : null}
        </div>
        <MenuSeparator />
        <MenuItem
          icon={theme === 'dark' ? <Sun /> : <Moon />}
          onClick={toggleTheme}
          closeOnClick={false}
        >
          {theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        </MenuItem>
        <MenuItem
          icon={<RefreshCw className={running ? 'animate-spin' : undefined} />}
          onClick={runSync}
          disabled={running}
        >
          {running ? 'Syncing inbox…' : 'Sync inbox'}
        </MenuItem>
        <MenuItem icon={<SlidersHorizontal />} onClick={() => setCustomizeOpen(true)}>
          Display
        </MenuItem>
        <MenuLinkItem
          href="#settings"
          icon={<Settings2 />}
          onClick={(event) => {
            if (!isPlainClick(event)) return;
            event.preventDefault();
            scrollTo('settings', 'push');
          }}
        >
          Settings
        </MenuLinkItem>
        <MenuItem icon={<Keyboard />} onClick={() => setShortcutsOpen(true)}>
          Keyboard shortcuts
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={<LogOut />} tone="danger" onClick={() => void handleLogout()}>
          {session?.mode === 'demo' ? 'End demo' : 'Sign out'}
        </MenuItem>
      </MenuContent>
    </MenuRoot>
  );
}
