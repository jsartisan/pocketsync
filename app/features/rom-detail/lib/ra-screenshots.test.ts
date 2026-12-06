import { describe, expect, it } from 'vitest';
import type { GameInfoAndUserProgress } from '@retroachievements/api';

import { raScreenshots } from './ra-screenshots';

const metadata = (fields: Partial<GameInfoAndUserProgress>) => fields as GameInfoAndUserProgress;

describe('raScreenshots', () => {
  it('lists the title and in-game screenshots as RetroAchievements media URLs', () => {
    expect(
      raScreenshots(metadata({ imageTitle: '/Images/1.png', imageIngame: '/Images/2.png' }))
    ).toEqual([
      { label: 'Title screen', url: 'https://media.retroachievements.org/Images/1.png' },
      { label: 'In game', url: 'https://media.retroachievements.org/Images/2.png' },
    ]);
  });

  it('leaves out screenshots the game has none of, and handles missing metadata', () => {
    expect(raScreenshots(metadata({ imageTitle: '', imageIngame: '/Images/2.png' }))).toHaveLength(
      1
    );
    expect(raScreenshots(undefined)).toEqual([]);
  });
});
