import { cn } from 'ui/lib/utils';

/** A full-width, touch-sized row in a mobile nav sheet. */
export const mobileNavRowStyles = cn(
  'text-foreground h-11 w-full justify-start gap-3 rounded-lg px-3 text-[15px] font-normal has-[>svg]:px-3',
  'current:bg-secondary current:font-medium'
);
