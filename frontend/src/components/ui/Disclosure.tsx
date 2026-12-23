import { useId, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DisclosureProps {
  /** Short label for what is hidden, e.g. "How this is calculated". */
  summary: React.ReactNode;
  /** Optional right-aligned meta such as a count or status. */
  meta?: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** `inline` for quiet toggles inside content, `panel` for bordered groups. */
  variant?: 'inline' | 'panel';
  className?: string;
  id?: string;
}

/**
 * Progressive-disclosure toggle (WAI-ARIA disclosure pattern). Hand-rolled rather than
 * Base UI Collapsible so the initial route stays inside the bundle budget.
 */
export function Disclosure({
  summary,
  meta,
  children,
  defaultOpen = false,
  open,
  onOpenChange,
  variant = 'inline',
  className,
  id,
}: DisclosureProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = open ?? uncontrolledOpen;
  const panelId = useId();

  const toggle = () => {
    const next = !isOpen;
    if (open === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  return (
    <div
      id={id}
      data-open={isOpen ? '' : undefined}
      className={cn(
        'group/disclosure',
        variant === 'panel' && 'rounded-xl border border-border bg-card',
        className,
      )}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        onClick={toggle}
        className={cn(
          'focus-ring flex w-full items-center gap-2 rounded-lg text-left text-sm font-medium text-foreground transition-colors hover:text-primary',
          variant === 'panel' ? 'min-h-12 px-4 sm:px-5' : 'min-h-10 py-2',
        )}
      >
        <ChevronRight
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[open]/disclosure:rotate-90 motion-reduce:transition-none"
        />
        <span className="flex-1">{summary}</span>
        {meta ? (
          <span className="shrink-0 text-sm font-normal text-muted-foreground">{meta}</span>
        ) : null}
      </button>
      {isOpen ? (
        <div
          id={panelId}
          className={cn(variant === 'panel' ? 'px-4 pb-4 sm:px-5 sm:pb-5' : 'pb-2 pl-6')}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
