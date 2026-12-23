import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Label } from '@/components/ui/Input';
import type { CardWorkspace } from './useCardWorkspace';

export function ObservedBalanceDialog({
  positionDialogOpen,
  setPositionDialogOpen,
  positionDraft,
  setPositionDraft,
  savePosition,
}: Pick<
  CardWorkspace,
  | 'positionDialogOpen'
  | 'setPositionDialogOpen'
  | 'positionDraft'
  | 'setPositionDraft'
  | 'savePosition'
>) {
  return (
    <Dialog
      open={positionDialogOpen}
      onClose={() => {
        if (!savePosition.isPending) setPositionDialogOpen(false);
      }}
      title="Record an observed balance"
      description="This saves a balance you observed for planning. It does not confirm an issuer value or contact your bank."
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (positionDraft.amount.trim() && Number(positionDraft.amount) >= 0) {
            savePosition.mutate();
          }
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="card-position-amount">Current outstanding</Label>
          <Input
            id="card-position-amount"
            data-dialog-initial-focus
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={positionDraft.amount}
            onChange={(event) =>
              setPositionDraft((current) => ({ ...current, amount: event.target.value }))
            }
            required
          />
          <p className="text-xs leading-5 text-muted-foreground">
            Enter the balance you observed. PFIS will label it user-entered, not issuer-verified.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="card-position-as-of">As of</Label>
          <Input
            id="card-position-as-of"
            type="date"
            value={positionDraft.asOf}
            onChange={(event) =>
              setPositionDraft((current) => ({ ...current, asOf: event.target.value }))
            }
            required
          />
        </div>
        {savePosition.error ? (
          <p role="alert" className="text-sm font-semibold text-danger">
            {savePosition.error.message}
          </p>
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setPositionDialogOpen(false)}
            disabled={savePosition.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={savePosition.isPending}>
            {savePosition.isPending ? 'Saving…' : 'Save user-observed position'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
