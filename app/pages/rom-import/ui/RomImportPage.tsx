import { PageLayout } from '@/widgets/page-layout/ui/PageLayout';
import { RomImportPanel } from '@/features/rom-import/ui/RomImportPanel';
import { OrganizeLibraryPanel } from '@/features/library-organize/ui/OrganizeLibraryPanel';
import { DuplicateGamesPanel } from '@/features/library-duplicates/ui/DuplicateGamesPanel';

export function RomImportPage() {
  return (
    <PageLayout title="Import" subtitle="Add games to your library and keep its folder tidy.">
      <div className="flex max-w-2xl flex-col gap-4">
        <RomImportPanel />
        <OrganizeLibraryPanel />
        <DuplicateGamesPanel />
      </div>
    </PageLayout>
  );
}
