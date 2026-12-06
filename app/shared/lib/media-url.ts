let mediaOrigin = '';

/**
 * Where `pocketsync-media` URLs start. The Tauri bridge sets the origin its webview uses
 * (`http://pocketsync-media.localhost` on Windows) before the app renders.
 */
export function setMediaOrigin(origin: string) {
  mediaOrigin = origin.replace(/\/$/, '');
}

export const coverUrl = (romId: string, version: number) =>
  `${mediaOrigin}/cover/${encodeURIComponent(romId)}?v=${version}`;
