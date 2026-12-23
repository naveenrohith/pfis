import { useMutation } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { Panel, Section } from '@/components/system/PageHeader';
import { Disclosure } from '@/components/ui/Disclosure';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthContext';
import { api } from '@/lib/api';

const INCLUDED_GROUPS = [
  'Profile, workspace preferences, and financial-day settings',
  'Transactions, source evidence, corrections, and import history',
  'Accounts, plans, budgets, goals, liabilities, and health records',
  'Forecast snapshots and their later measured outcomes',
  'Temporal decisions and planning history used for historical forecasts',
  'Recommendation decisions, relevance feedback, and outcome checks',
  'Your household records, with other members replaced by stable aliases',
];

const EXCLUDED_GROUPS = [
  'Password hashes, login sessions, and CSRF or OAuth state',
  'Gmail access and refresh credentials',
  'Temporary job leases and PFIS-wide merchant reference data',
];

function saveDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function DataExportSettings() {
  const { user } = useAuth();
  const { notify } = useToast();
  const exportData = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('Sign in to export your data.');
      return api.portableExport(user.id);
    },
    onSuccess: ({ blob, filename }) => {
      saveDownload(blob, filename);
      notify('Portable copy downloaded', 'success');
    },
    onError: (error) => notify((error as Error).message, 'error'),
  });

  return (
    <Section
      id="portable-export"
      title="Export your data"
      description="A ZIP with a manifest of every file, field, row count and checksum."
    >
      <Panel className="space-y-4">
        <p className="text-sm text-muted-foreground">
          The archive includes source evidence and may contain sensitive financial details. Store it
          securely. <span className="whitespace-nowrap text-foreground">Schema version 6</span>
        </p>

        <Disclosure summary="What’s included" meta={`${INCLUDED_GROUPS.length} groups`}>
          <div className="grid gap-4 pt-2 sm:grid-cols-2">
            <section aria-labelledby="portable-included">
              <h3 id="portable-included" className="text-sm font-medium text-foreground">
                Included record groups
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {INCLUDED_GROUPS.map((group) => (
                  <li key={group}>{group}</li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="portable-excluded">
              <h3 id="portable-excluded" className="text-sm font-medium text-foreground">
                Always excluded
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {EXCLUDED_GROUPS.map((group) => (
                  <li key={group}>{group}</li>
                ))}
              </ul>
            </section>
          </div>
        </Disclosure>

        <div className="flex justify-end border-t border-border pt-4">
          <Button
            onClick={() => exportData.mutate()}
            disabled={!user || exportData.isPending}
            className="w-full sm:w-auto"
          >
            <Download aria-hidden="true" className="h-4 w-4" />
            {exportData.isPending ? 'Preparing copy…' : 'Download portable copy'}
          </Button>
        </div>

        {exportData.isError ? (
          <p role="alert" className="text-sm text-danger">
            The portable copy could not be prepared. {exportData.error.message}
          </p>
        ) : null}
      </Panel>
    </Section>
  );
}
