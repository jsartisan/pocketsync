import type { GameInfoAndUserProgress } from '@retroachievements/api';

import { raMediaUrl } from './format';

/** RetroAchievements' title and in-game screenshots, when the game is verified. */
export function raScreenshots(metadata: GameInfoAndUserProgress | null | undefined) {
  const shots = [
    { label: 'Title screen', path: metadata?.imageTitle },
    { label: 'In game', path: metadata?.imageIngame },
  ];
  const found: { label: string; url: string }[] = [];
  for (const shot of shots) {
    if (!shot.path) continue;
    found.push({ label: shot.label, url: raMediaUrl(shot.path) });
  }
  return found;
}
