import type { Shelf } from '@/entities/rom/model/shelf';
import { RomBrowser } from '@/widgets/rom-browser/ui/RomBrowser';

export type TagPageProps = {
  shelf: Shelf;
  tag: string;
};

export function TagPage({ shelf, tag }: TagPageProps) {
  return <RomBrowser shelf={shelf} scope={{ mode: 'tag', tag }} />;
}
