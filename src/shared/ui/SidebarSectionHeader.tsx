import { cn } from 'ui/lib/utils';
import { ComponentProps } from 'react';

export type SidebarSectionHeaderProps = ComponentProps<'div'> & {
  label: string;
};

export function SidebarSectionHeader({ label, className, ...props }: SidebarSectionHeaderProps) {
  return (
    <div
      {...props}
      className={cn(
        'text-foreground/50 flex h-4 w-full items-center px-2 text-[11px] font-medium uppercase select-none',
        className
      )}
    >
      <div className="box-trim">{label}</div>
    </div>
  );
}
