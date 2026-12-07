import { Icon } from 'ui/components/Icon';
import { IconFilterStar } from '@tabler/icons-react';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from 'ui/components/Empty';

import type { Shelf } from '@/entities/rom/model/shelf';
import { RomBrowser } from '@/widgets/rom-browser/ui/RomBrowser';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';

export type CollectionPageProps = {
  shelf: Shelf;
  collectionId: string;
};

export function CollectionPage({ shelf, collectionId }: CollectionPageProps) {
  const { data: settings, isPending } = useAppSettingsQuery();
  const collection = settings?.smartCollections?.find(({ id }) => id === collectionId);

  if (collection) return <RomBrowser shelf={shelf} scope={{ mode: 'collection', collection }} />;
  if (isPending) return null;
  return (
    <Empty className="h-full">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon icon={IconFilterStar} size="lg" />
        </EmptyMedia>
        <EmptyTitle>Collection not found</EmptyTitle>
        <EmptyDescription>
          It may have been deleted. Your games are still in the library.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
