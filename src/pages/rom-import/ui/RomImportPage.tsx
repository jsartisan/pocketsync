import { PageLayout } from '@/widgets/page-layout/ui/PageLayout';
import { RomImportPanel } from '@/features/rom-import/ui/RomImportPanel';

export function RomImportPage() {
  return (
    <PageLayout title="ROM Import" subtitle="Add ROM files to your library">
      <RomImportPanel />
    </PageLayout>
  );
}
