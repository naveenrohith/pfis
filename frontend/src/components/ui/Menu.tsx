import { Menu as BaseMenu } from '@base-ui/react/menu';
import { cn } from '@/lib/utils';

export function MenuRoot(props: React.ComponentProps<typeof BaseMenu.Root>) {
  return <BaseMenu.Root {...props} />;
}

export function MenuTrigger(props: React.ComponentProps<typeof BaseMenu.Trigger>) {
  return <BaseMenu.Trigger {...props} />;
}

export function MenuContent({
  children,
  align = 'end',
  className,
  'aria-label': ariaLabel,
}: {
  children: React.ReactNode;
  align?: 'start' | 'center' | 'end';
  className?: string;
  'aria-label'?: string;
}) {
  return (
    <BaseMenu.Portal>
      <BaseMenu.Positioner align={align} sideOffset={6} className="z-[60] outline-none">
        <BaseMenu.Popup
          aria-label={ariaLabel}
          className={cn(
            'min-w-[13rem] origin-[var(--transform-origin)] rounded-xl bg-card p-1 text-sm text-card-foreground shadow-overlay outline-none transition-[opacity,transform] duration-[120ms] data-[ending-style]:scale-[0.98] data-[starting-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0',
            className,
          )}
        >
          {children}
        </BaseMenu.Popup>
      </BaseMenu.Positioner>
    </BaseMenu.Portal>
  );
}

const itemClass =
  'flex min-h-9 w-full cursor-default select-none items-center gap-2.5 rounded-lg px-2.5 text-sm text-foreground outline-none data-[highlighted]:bg-muted data-[disabled]:opacity-50 [@media(pointer:coarse)]:min-h-11';

export function MenuItem({
  children,
  onClick,
  icon,
  tone = 'default',
  disabled,
  closeOnClick,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  icon?: React.ReactNode;
  tone?: 'default' | 'danger';
  disabled?: boolean;
  closeOnClick?: boolean;
}) {
  return (
    <BaseMenu.Item
      onClick={onClick}
      disabled={disabled}
      closeOnClick={closeOnClick}
      className={cn(itemClass, tone === 'danger' && 'text-danger')}
    >
      {icon ? (
        <span aria-hidden="true" className="text-muted-foreground [&>svg]:h-4 [&>svg]:w-4">
          {icon}
        </span>
      ) : null}
      {children}
    </BaseMenu.Item>
  );
}

export function MenuLinkItem({
  children,
  href,
  icon,
  onClick,
}: {
  children: React.ReactNode;
  href: string;
  icon?: React.ReactNode;
  onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <BaseMenu.LinkItem href={href} onClick={onClick} className={itemClass}>
      {icon ? (
        <span aria-hidden="true" className="text-muted-foreground [&>svg]:h-4 [&>svg]:w-4">
          {icon}
        </span>
      ) : null}
      {children}
    </BaseMenu.LinkItem>
  );
}

export function MenuSeparator() {
  return <BaseMenu.Separator className="mx-1 my-1 h-px bg-border" />;
}

export function MenuLabel({ children }: { children: React.ReactNode }) {
  return <div className="px-2.5 pb-1 pt-2 text-xs text-muted-foreground">{children}</div>;
}
