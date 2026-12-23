import { forwardRef } from 'react';
import { Bell } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Top-bar bell. `count` shows how many items need the user. */
export const AttentionBell = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { count?: number; urgent?: boolean }
>(function AttentionBell({ count = 0, urgent = false, className, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={
        count ? `Needs attention: ${count} ${count === 1 ? 'item' : 'items'}` : 'Needs attention'
      }
      {...props}
      className={cn(
        'focus-ring relative grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors duration-[120ms] hover:bg-muted hover:text-foreground data-[popup-open]:bg-muted data-[popup-open]:text-foreground',
        className,
      )}
    >
      <Bell aria-hidden="true" className="h-[18px] w-[18px]" />
      {count ? (
        <span
          aria-hidden="true"
          className={cn(
            'absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full px-1 text-[0.6875rem] font-semibold leading-4 tabular-nums',
            urgent ? 'bg-danger text-white' : 'bg-primary text-primary-foreground',
          )}
        >
          {count > 9 ? '9+' : count}
        </span>
      ) : null}
    </button>
  );
});
