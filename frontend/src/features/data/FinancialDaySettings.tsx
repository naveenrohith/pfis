import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Panel, Section } from '@/components/system/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthContext';

const FALLBACK_TIMEZONES = [
  'UTC',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
];

const timezoneProvider = Intl as typeof Intl & {
  supportedValuesOf?: (key: 'timeZone') => string[];
};
const SUPPORTED_TIMEZONES = timezoneProvider.supportedValuesOf?.('timeZone') ?? FALLBACK_TIMEZONES;

function formatBoundary(timezone: string): string | null {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'full',
      timeStyle: 'short',
      timeZone: timezone,
    }).format(new Date());
  } catch {
    return null;
  }
}

export function FinancialDaySettings() {
  const { user, updateProfile } = useAuth();
  const { notify } = useToast();
  const [timezone, setTimezone] = useState(user?.timezone ?? 'Asia/Kolkata');

  useEffect(() => {
    if (user?.timezone) setTimezone(user.timezone);
  }, [user?.timezone]);

  const boundary = useMemo(() => formatBoundary(timezone.trim()), [timezone]);
  const save = useMutation({
    mutationFn: () => updateProfile({ timezone: timezone.trim() }),
    onSuccess: () => notify('Financial day saved', 'success'),
    onError: (error) => notify((error as Error).message, 'error'),
  });
  const unchanged = timezone.trim() === user?.timezone;

  return (
    <Section
      id="financial-day"
      title="Financial day"
      description="When Today, freshness and forecasts roll over. Transaction dates don’t change."
    >
      <Panel>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (boundary && !unchanged && !save.isPending) save.mutate();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="financial-timezone">IANA timezone</Label>
            <Input
              id="financial-timezone"
              name="timezone"
              list="financial-timezones"
              value={timezone}
              onChange={(event) => setTimezone(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              aria-describedby="financial-timezone-help financial-timezone-error"
            />
            <datalist id="financial-timezones">
              {SUPPORTED_TIMEZONES.map((value) => (
                <option key={value} value={value} />
              ))}
            </datalist>
            <p id="financial-timezone-help" className="text-sm text-muted-foreground">
              Use a city-based timezone so daylight saving stays correct.
            </p>
            {boundary ? null : (
              <p id="financial-timezone-error" role="alert" className="text-sm text-danger">
                Enter a valid timezone such as Asia/Kolkata or America/New_York.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm">
              <span className="text-muted-foreground">Now </span>
              <span className="font-medium text-foreground">
                {boundary ?? 'Waiting for a valid timezone'}
              </span>
            </p>
            <Button
              type="submit"
              className="w-full shrink-0 sm:w-auto"
              disabled={!user || !boundary || unchanged || save.isPending}
            >
              {save.isPending ? 'Saving…' : 'Save financial day'}
            </Button>
          </div>
        </form>
      </Panel>
    </Section>
  );
}
