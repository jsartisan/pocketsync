import type { SystemCode } from '@/types/system';
import type { Shelf } from '@/entities/rom/model/shelf';
import { RomBrowser } from '@/widgets/rom-browser/ui/RomBrowser';

export type SystemPageProps = {
  shelf: Shelf;
  system: SystemCode;
};

export function SystemPage({ shelf, system }: SystemPageProps) {
  return <RomBrowser shelf={shelf} scope={{ mode: 'system', system }} />;
}
