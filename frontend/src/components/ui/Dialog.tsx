import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  /** `sm` confirm, `md` forms (default), `lg` detail/multi-column content. */
  size?: 'sm' | 'md' | 'lg';
  /** Sticky action row rendered below scrollable content. */
  footer?: React.ReactNode;
}

const sizeClass = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-2xl' } as const;

/** Restores the page overflow captured at open, in case scroll lock leaves it set. */
function useRestoreOverflow(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);
}

function useInitialFocus(popupRef: React.RefObject<HTMLDivElement | null>) {
  return () => {
    const popup = popupRef.current;
    return (
      popup?.querySelector<HTMLElement>('[data-dialog-initial-focus]') ??
      popup?.querySelector<HTMLElement>(
        'input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
      ) ??
      true
    );
  };
}

function CloseButton({ className }: { className?: string }) {
  return (
    <BaseDialog.Close
      aria-label="Close dialog"
      className={cn(
        'focus-ring grid h-10 w-10 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
        className,
      )}
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </BaseDialog.Close>
  );
}

const backdropClass =
  'fixed inset-0 z-50 bg-surface-strong/30 transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0';

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  className,
  size = 'md',
  footer,
}: DialogProps) {
  const popupRef = useRef<HTMLDivElement>(null);
  const initialFocus = useInitialFocus(popupRef);
  useRestoreOverflow(open);

  return (
    <BaseDialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className={backdropClass} />
        <BaseDialog.Viewport className="fixed inset-0 z-50 grid min-h-full place-items-center overflow-y-auto p-4 sm:p-8">
          <BaseDialog.Popup
            ref={popupRef}
            aria-modal="true"
            initialFocus={initialFocus}
            className={cn(
              'relative w-full animate-fade-in rounded-xl bg-card text-card-foreground shadow-overlay outline-none',
              sizeClass[size],
              className,
            )}
          >
            <div className="p-6">
              <div className="mb-5 pr-12">
                <BaseDialog.Title className="text-lg font-semibold leading-tight tracking-tight">
                  {title}
                </BaseDialog.Title>
                {description ? (
                  <BaseDialog.Description className="mt-1 text-sm leading-6 text-muted-foreground">
                    {description}
                  </BaseDialog.Description>
                ) : null}
              </div>
              <CloseButton className="absolute right-3 top-3" />
              {children}
            </div>
            {footer ? (
              <div className="flex flex-col-reverse gap-2 border-t border-border px-6 py-4 sm:flex-row sm:justify-end">
                {footer}
              </div>
            ) : null}
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

/**
 * Detail surface: slides in from the right on wide screens and rises from the
 * bottom on small screens, keeping list context visible behind it.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: SheetProps) {
  const popupRef = useRef<HTMLDivElement>(null);
  const initialFocus = useInitialFocus(popupRef);
  useRestoreOverflow(open);

  return (
    <BaseDialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className={backdropClass} />
        <BaseDialog.Popup
          ref={popupRef}
          aria-modal="true"
          initialFocus={initialFocus}
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-xl bg-card text-card-foreground shadow-overlay outline-none transition-transform duration-200 ease-out data-[ending-style]:translate-y-full data-[starting-style]:translate-y-full',
            'md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[28rem] md:rounded-none md:rounded-l-xl md:data-[ending-style]:translate-x-full md:data-[ending-style]:translate-y-0 md:data-[starting-style]:translate-x-full md:data-[starting-style]:translate-y-0',
            className,
          )}
        >
          <div className="flex items-start gap-3 border-b border-border px-5 py-4">
            <div className="min-w-0 flex-1">
              <BaseDialog.Title className="text-base font-semibold leading-tight">
                {title}
              </BaseDialog.Title>
              {description ? (
                <BaseDialog.Description className="mt-1 text-sm text-muted-foreground">
                  {description}
                </BaseDialog.Description>
              ) : null}
            </div>
            <CloseButton className="-mr-2 -mt-1" />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
            {children}
          </div>
          {footer ? (
            <div className="flex flex-col-reverse gap-2 border-t border-border px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">
              {footer}
            </div>
          ) : null}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
  pending?: boolean;
  children?: React.ReactNode;
}

/** Shared confirmation pattern; destructive actions use `tone="danger"`. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'default',
  pending,
  children,
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const working = pending ?? busy;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={working} data-dialog-initial-focus>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            disabled={working}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}
