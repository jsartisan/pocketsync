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

/** A port from the Recompa catalog, which lists every Android port it knows. */
export type PortStatus = {
  id: string;
  name: string;
  /** The console or computer the game came from, such as "Nintendo 64" or "pc". */
  platform: string;
  /** `recomp`, `decomp`, `source-port` or `emulator`, when the catalog says. */
  kind: string | null;
  description: string;
  cover: string | null;
  /** The GitHub page of the build Pocketsync installs. */
  url: string;
  installed: boolean;
  /** What the port needs from the user, such as "Majora's Mask ROM (N64)". */
  needs: string | null;
  /** Library games that provide what it needs. */
  libraryGames: string[];
  /** Whether Pocketsync can install it here. Only Android can; a computer lists ports to browse. */
  installHere: boolean;
  /** Whether this phone's Android is new enough for it. Always true off Android. */
  supported: boolean;
};
