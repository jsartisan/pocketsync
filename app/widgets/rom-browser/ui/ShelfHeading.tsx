import { Icon } from 'ui/components/Icon';
import { IconUpload } from '@tabler/icons-react';
import { LinkButton } from 'ui/components/LinkButton';

import type { Shelf } from '@/entities/rom/model/shelf';
import { thisDeviceName } from '@/shared/lib/this-device';
import { RefreshLibraryButton } from '@/features/library-refresh/ui/RefreshLibraryButton';

export type ShelfHeadingProps = {
  shelf: Shelf;
};

/** Names the list on screen, and on the library offers Import and Refresh. */
export function ShelfHeading({ shelf }: ShelfHeadingProps) {
  const title = shelf === 'device' ? `On this ${thisDeviceName()}` : 'Library';
  return (
    <div className="flex items-center gap-2">
      <h1 className="truncate pl-3 text-sm font-semibold max-md:hidden">{title}</h1>
      {shelf === 'library' ? (
        <>
          <LinkButton to="/import" variant="outline" size="sm" aria-label="Import games">
            <Icon icon={IconUpload} size="sm" />
            <span className="max-md:hidden">Import</span>
          </LinkButton>
          <RefreshLibraryButton />
        </>
      ) : null}
    </div>
  );
}
