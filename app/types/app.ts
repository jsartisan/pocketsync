/** What an app in the Apps tab is for. `pc` apps play PC games and aren't linked to the library. */
export type AppKind = 'frontend' | 'port' | 'driver' | 'pc';

/**
 * What the card's button does when the app is missing. `download`: Pocketsync installs it.
 * `play-store` and `website`: the button opens `url`.
 */
export type AppSource = 'download' | 'play-store' | 'website';

/** A port's link to the library: what it needs, and the library games that provide it. */
export type AppUnlock = {
  game: string;
  libraryGames: string[];
};

export type AppStatus = {
  id: string;
  name: string;
  kind: AppKind;
  description: string;
  installed: boolean;
  source: AppSource;
  /** The store page or website, or the project's homepage for a download. */
  url: string;
  unlock: AppUnlock | null;
};

export type AppInstallProgress = {
  appId: string;
  received: number;
  total: number | null;
};
