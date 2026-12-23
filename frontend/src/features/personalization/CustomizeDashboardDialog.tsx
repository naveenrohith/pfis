import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Input';
import { Segmented } from '@/components/ui/Segmented';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthContext';
import { queryKeys, useDashboardPreferences } from '@/features/workspace/queries';
import { api } from '@/lib/api';
import type { DashboardPreferences, GuidancePeriod } from '@/lib/types';
import { useTheme } from '@/components/theme/ThemeProvider';

type Density = DashboardPreferences['density'];
type ThemePreference = DashboardPreferences['theme'];

function resolveTheme(theme: ThemePreference) {
  if (theme !== 'system') return theme;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Display preferences that follow the account: density, theme and briefing rhythm. */
export function CustomizeDashboardDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const preferences = useDashboardPreferences();
  const [density, setDensity] = useState<Density>('comfortable');
  const [themePreference, setThemePreference] = useState<ThemePreference>('system');
  const [briefingCadence, setBriefingCadence] = useState<GuidancePeriod>('daily');
  const { setTheme } = useTheme();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  function applyDraft(data: DashboardPreferences) {
    setDensity(data.density);
    setThemePreference(data.theme);
    setBriefingCadence(data.briefing_cadence);
  }

  useEffect(() => {
    if (preferences.data) applyDraft(preferences.data);
  }, [preferences.data]);

  function commit(data: DashboardPreferences) {
    if (user) queryClient.setQueryData(queryKeys.dashboardPreferences(user.id), data);
    setTheme(resolveTheme(data.theme));
  }

  const save = useMutation({
    mutationFn: () => {
      if (!user) throw new Error('Sign in to save display preferences');
      return api.updateDashboardPreferences(user.id, {
        layout_version: preferences.data?.layout_version ?? 1,
        widgets: preferences.data?.widgets ?? [],
        density,
        theme: themePreference,
        briefing_cadence: briefingCadence,
      });
    },
    onSuccess: (data) => {
      commit(data);
      notify('Display preferences saved', 'success');
      onClose();
    },
    onError: (error) => notify((error as Error).message, 'error'),
  });

  const reset = useMutation({
    mutationFn: () => {
      if (!user) throw new Error('Sign in to reset display preferences');
      return api.resetDashboardPreferences(user.id);
    },
    onSuccess: (data) => {
      commit(data);
      applyDraft(data);
      notify('Display preferences reset', 'success');
    },
    onError: (error) => notify((error as Error).message, 'error'),
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Display"
      description="Saved to your account and used on every device."
      size="md"
      footer={
        <>
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => reset.mutate()}
            disabled={reset.isPending}
          >
            Reset
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending || !preferences.data}>
            {save.isPending ? 'Saving…' : 'Save layout'}
          </Button>
        </>
      }
    >
      <div className="grid gap-5">
        <div className="grid gap-2">
          <span className="text-sm font-medium">Density</span>
          <Segmented<Density>
            aria-label="Density"
            value={density}
            onChange={setDensity}
            options={[
              { value: 'comfortable', label: 'Comfortable' },
              { value: 'compact', label: 'Compact' },
            ]}
          />
        </div>
        <div className="grid gap-2">
          <span className="text-sm font-medium">Theme</span>
          <Segmented<ThemePreference>
            aria-label="Theme"
            value={themePreference}
            onChange={setThemePreference}
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
        </div>
        <label className="grid gap-2">
          <span className="text-sm font-medium">Financial briefing rhythm</span>
          <Select
            value={briefingCadence}
            onChange={(event) => setBriefingCadence(event.target.value as GuidancePeriod)}
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </Select>
          <span className="text-sm text-muted-foreground">
            Sets how the in-app brief is framed. Nothing is sent outside PFIS.
          </span>
        </label>
      </div>
    </Dialog>
  );
}
