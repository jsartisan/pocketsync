import type { AppStyle } from '@/types/settings';

export type AppStyleOption = { id: AppStyle; label: string };

export const APP_STYLES: readonly AppStyleOption[] = [
  { id: 'default', label: 'Default' },
  { id: 'pixel', label: 'Pixel' },
  { id: 'flat', label: 'Flat' },
  { id: 'crt', label: 'CRT terminal' },
  { id: 'synthwave', label: 'Synthwave' },
  { id: 'lcd', label: 'Pocket LCD' },
  { id: 'deck', label: 'Deck' },
  { id: 'neon-split', label: 'Neon split' },
  { id: 'wave', label: 'Wave' },
];
