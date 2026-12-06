import { cn } from 'ui/lib/utils';

import { DETAILS_COLUMNS } from '../model/details-columns';

export function RomDetailsHeader() {
  return (
    <div aria-hidden className="shrink-0 overflow-hidden px-5 [scrollbar-gutter:stable]">
      <div
        className={cn(
          DETAILS_COLUMNS,
          'text-muted-foreground border-b px-2 pb-1.5 text-xs font-medium'
        )}
      >
        <span>Name</span>
        <span>System</span>
        <span>Region</span>
        <span className="text-right">Size</span>
        <span>Added</span>
      </div>
    </div>
  );
}
