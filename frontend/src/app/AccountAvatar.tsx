import { forwardRef } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Avatar button that opens the account menu; also the lazy-load placeholder. */
export const AccountAvatar = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement>
>(function AccountAvatar({ className, ...props }, ref) {
  const { user } = useAuth();
  return (
    <button
      ref={ref}
      type="button"
      aria-label="Open account menu"
      {...props}
      className={cn(
        'focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="grid h-8 w-8 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground transition-colors duration-[120ms] hover:bg-accent/80"
      >
        {initials(user?.name || user?.email || '?')}
      </span>
    </button>
  );
});
