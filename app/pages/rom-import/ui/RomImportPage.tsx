import { PageLayout } from '@/widgets/page-layout/ui/PageLayout';
import { RomImportPanel } from '@/features/rom-import/ui/RomImportPanel';
import { OrganizeLibraryPanel } from '@/features/library-organize/ui/OrganizeLibraryPanel';
import { DuplicateGamesPanel } from '@/features/library-duplicates/ui/DuplicateGamesPanel';

export function RomImportPage() {
  return (
    <PageLayout title="ROM Import" subtitle="Add ROM files to your library">
      <RomImportPanel />
      <OrganizeLibraryPanel />
      <DuplicateGamesPanel />
    </PageLayout>
  );
}
