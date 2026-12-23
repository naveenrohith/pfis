import { Popover } from '@base-ui/react/popover';
import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import { cn } from '@/lib/utils';

const popupClass =
  'max-w-xs rounded-lg bg-surface-strong px-3 py-2 text-xs leading-5 text-background shadow-overlay outline-none transition-opacity duration-[120ms] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0';

export const TooltipProvider = BaseTooltip.Provider;

/** Hover/focus hint for icon-only controls. Content must be non-essential. */
export function Tooltip({
  content,
  children,
  side = 'top',
}: {
  content: React.ReactNode;
  children: React.ReactElement;
  side?: 'top' | 'bottom' | 'left' | 'right';
}) {
  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={children} delay={350} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner side={side} sideOffset={6} className="z-[70]">
          <BaseTooltip.Popup className={popupClass}>{content}</BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}

/**
 * Click/tap popover for essential supplementary detail (e.g. provenance).
 * Unlike Tooltip it works on touch and keeps content reachable by keyboard.
 */
export function InfoPopover({
  trigger,
  title,
  children,
  side = 'bottom',
  align = 'start',
  className,
}: {
  trigger: React.ReactElement;
  title?: React.ReactNode;
  children: React.ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
  className?: string;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger render={trigger} />
      <Popover.Portal>
        <Popover.Positioner side={side} align={align} sideOffset={6} className="z-[70]">
          <Popover.Popup
            className={cn(
              'w-72 max-w-[calc(100vw-2rem)] rounded-xl bg-card p-4 text-sm text-card-foreground shadow-overlay outline-none transition-opacity duration-[120ms] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0',
              className,
            )}
          >
            {title ? (
              <Popover.Title className="mb-1 text-sm font-semibold">{title}</Popover.Title>
            ) : null}
            <div className="text-muted-foreground">{children}</div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
