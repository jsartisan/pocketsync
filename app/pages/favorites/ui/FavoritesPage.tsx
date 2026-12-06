import { RomBrowser } from '@/widgets/rom-browser/ui/RomBrowser';

export function FavoritesPage() {
  return <RomBrowser scope={{ mode: 'favorites' }} />;
}
