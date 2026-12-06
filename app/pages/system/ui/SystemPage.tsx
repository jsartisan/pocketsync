import type { SystemCode } from '@/types/system';
import { RomBrowser } from '@/widgets/rom-browser/ui/RomBrowser';

export type SystemPageProps = {
  system: SystemCode;
};

export function SystemPage({ system }: SystemPageProps) {
  return <RomBrowser scope={{ mode: 'system', system }} />;
}
