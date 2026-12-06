import { RomBrowser } from '@/widgets/rom-browser/ui/RomBrowser';

export type TagPageProps = {
  tag: string;
};

export function TagPage({ tag }: TagPageProps) {
  return <RomBrowser scope={{ mode: 'tag', tag }} />;
}
