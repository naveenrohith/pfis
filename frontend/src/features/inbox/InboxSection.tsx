import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton, EmptyState } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthContext';
import {
  queryKeys,
  useAutoSyncStatus,
  useEmails,
  useSyncStatus,
} from '@/features/workspace/queries';
import { useSync } from '@/features/workspace/SyncContext';
import { useDashboardUi } from '@/app/DashboardUiContext';
import { api, ApiError } from '@/lib/api';
import { formatTime } from '@/lib/format';

const GMAIL_ERROR_MESSAGES: Record<string, string> = {
  access_denied: 'Gmail access was not connected. Your PFIS workspace is still available.',
  consent_required: 'Gmail permission was not completed. You can try connecting again.',
  missing_code: 'Google did not return a connection code. Try connecting Gmail again.',
  gmail_scope_required:
    'Read-only Gmail permission is required to sync your inbox. Try connecting again and approve it.',
  gmail_account_conflict: 'This Gmail account could not be connected to this workspace.',
  gmail_account_mismatch:
    'A different Gmail account is already connected. Reconnect the existing account instead.',
  gmail_connection_invalidated:
    'That Gmail connection request expired or was canceled. Start a new connection if you still want to sync Gmail.',
  gmail_identity_invalid: 'Google could not verify the Gmail account. Try connecting again.',
  gmail_connection_forbidden:
    'Gmail connection was not allowed. Try again or contact your administrator.',
  provider_unavailable: 'Google is temporarily unavailable. Try connecting Gmail again shortly.',
  provider_rejected: 'Google did not complete the Gmail connection. You can try again.',
  gmail_connection_failed: 'PFIS could not complete the Gmail connection. Try again.',
};

type GmailNotice = { kind: 'success' | 'error'; message: string };

export function InboxSection() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const emails = useEmails();
  const syncStatus = useSyncStatus();
  const autoSync = useAutoSyncStatus();
  const { gmailConnectUrl } = useSync();
  const { scrollTo } = useDashboardUi();
  const [notice, setNotice] = useState<GmailNotice | null>(null);
  const [disconnectOpen, setDisconnectOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authResult = params.get('gmail_auth');
    const errorCode = params.get('gmail_error');

    if (authResult === 'success') {
      setNotice({ kind: 'success', message: 'Gmail is connected. Your inbox is ready to sync.' });
    } else if (errorCode) {
      setNotice({
        kind: 'error',
        message: GMAIL_ERROR_MESSAGES[errorCode] ?? 'Gmail connection could not be completed.',
      });
    }

    if (authResult || errorCode) {
      params.delete('gmail_auth');
      params.delete('gmail_error');
      const query = params.toString();
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`,
      );
    }
  }, []);

  const disconnected =
    autoSync.data === null || (autoSync.error instanceof ApiError && autoSync.error.status === 404);
  const needsReauthorization =
    autoSync.data?.connection_status === 'reauthorization_required' ||
    (autoSync.data?.status === 'paused' && Boolean(autoSync.data.error));

  const disconnect = useMutation({
    mutationFn: () => api.disconnectGmail(user!.id),
    onSuccess: async (result) => {
      setDisconnectOpen(false);
      await queryClient.invalidateQueries({ queryKey: queryKeys.autoSyncStatus(user!.id) });
      if (result.provider_revocation === 'revoked') {
        notify('Gmail disconnected and provider access revoked', 'success');
      } else {
        notify(
          'Gmail disconnected locally. Review Google Account permissions because provider revocation could not be confirmed.',
          'error',
        );
      }
    },
    onError: (error) => notify((error as Error).message, 'error'),
  });

  const intervalMinutes = Math.round((autoSync.data?.interval_seconds ?? 300) / 60);
  const syncLine = needsReauthorization
    ? `Gmail access needs renewing. After reconnecting, auto-sync resumes every ${intervalMinutes} minutes.`
    : disconnected
      ? 'Gmail isn’t connected, so nothing syncs automatically.'
      : autoSync.data?.enabled
        ? `Auto-sync ${autoSync.data.status} · every ${intervalMinutes} min`
        : 'Auto-sync is off.';

  return (
    <section aria-labelledby="synced-emails-title" className="space-y-4">
      {notice ? (
        <div
          role={notice.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
            notice.kind === 'error'
              ? 'border-danger/30 text-danger'
              : 'border-success/30 text-success'
          }`}
        >
          {notice.kind === 'error' ? (
            <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{notice.message}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 id="synced-emails-title" className="text-lg font-semibold tracking-tight">
            Synced emails
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {emails.data
              ? `${emails.data.all_total} synced · ${emails.data.processed_total} processed · ${emails.data.unprocessed_total} waiting · ${syncStatus.data?.runs.length ?? 0} runs`
              : 'Loading…'}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => scrollTo('transactions')}>
          Open transactions <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Button>
      </div>

      {emails.isLoading ? (
        <div className="grid gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : !emails.data?.emails.length ? (
        <EmptyState
          icon={<Mail aria-hidden="true" />}
          title={disconnected ? 'Connect Gmail to start syncing' : 'No emails yet'}
          description={
            disconnected
              ? 'Financial emails appear here once Gmail is connected.'
              : 'Run a sync to bring in financial emails.'
          }
        />
      ) : (
        <ul className="max-h-[32rem] divide-y divide-border overflow-y-auto rounded-xl border border-border bg-card">
          {emails.data.emails.map((email, i) => (
            <li
              key={email.id ?? i}
              className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-4"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{email.subject || '(no subject)'}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {email.sender} · {formatTime(email.received_at)}
                </p>
              </div>
              <Badge variant={email.processed ? 'outline' : 'warning'} className="self-start">
                {email.processed ? 'Processed' : 'Waiting'}
              </Badge>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p
          className="flex items-start gap-2 text-sm text-muted-foreground"
          role={needsReauthorization ? 'alert' : undefined}
        >
          {needsReauthorization ? (
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          ) : null}
          {syncLine}
        </p>
        {needsReauthorization && gmailConnectUrl ? (
          <ButtonLink variant="outline" size="sm" href={gmailConnectUrl}>
            Reconnect Gmail
          </ButtonLink>
        ) : autoSync.data ? (
          <Button
            variant="ghost"
            size="sm"
            className="text-danger"
            onClick={() => setDisconnectOpen(true)}
          >
            Disconnect Gmail
          </Button>
        ) : null}
      </div>

      <Dialog
        open={disconnectOpen}
        onClose={() => {
          if (!disconnect.isPending) setDisconnectOpen(false);
        }}
        title="Disconnect Gmail?"
        description="PFIS will stop future inbox access and ask Google to revoke the grant."
      >
        <p className="text-sm leading-6 text-muted-foreground">
          Already synced emails, transactions, and their evidence stay in PFIS. You can manage those
          records separately from this connection.
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            data-dialog-initial-focus
            variant="ghost"
            onClick={() => setDisconnectOpen(false)}
            disabled={disconnect.isPending}
          >
            Keep connected
          </Button>
          <Button
            variant="danger"
            onClick={() => disconnect.mutate()}
            disabled={disconnect.isPending}
          >
            {disconnect.isPending ? 'Disconnecting…' : 'Disconnect Gmail'}
          </Button>
        </div>
        {disconnect.error ? (
          <p role="alert" className="mt-3 text-sm font-semibold text-danger">
            {disconnect.error.message}
          </p>
        ) : null}
      </Dialog>
    </section>
  );
}
