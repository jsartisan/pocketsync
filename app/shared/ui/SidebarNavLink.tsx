import { cn } from 'ui/lib/utils';
import { ComponentProps } from 'react';
import { LinkButton } from 'ui/components/LinkButton';

export const sidebarNavLinkStyles = cn(
  'text-foreground/70 flex h-7.5 w-full justify-start overflow-hidden rounded-md text-[13px] has-[>svg]:px-2',
  'current:bg-background current:text-foreground current:font-medium current:shadow-inset-100 current:opacity-100',
  'dark:current:bg-accent'
);

export type SidebarNavLinkProps = ComponentProps<typeof LinkButton>;

export const SidebarNavLink = (props: SidebarNavLinkProps) => (
  <LinkButton {...props} className={cn(sidebarNavLinkStyles, props.className)} variant="ghost" />
);
