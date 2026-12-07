import type { Shelf } from '@/entities/rom/model/shelf';
import { RomBrowser } from '@/widgets/rom-browser/ui/RomBrowser';

export type LibraryPageProps = {
  shelf: Shelf;
};

export function LibraryPage({ shelf }: LibraryPageProps) {
  return <RomBrowser shelf={shelf} scope={{ mode: 'all' }} />;
}
