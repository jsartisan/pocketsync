let mediaOrigin = 'pocketsync-media:/';

/**
 * Where `pocketsync-media` URLs start. Electron serves `pocketsync-media://cover/<id>`; the Tauri
 * bridge sets the origin its webview uses (`http://pocketsync-media.localhost` on Windows).
 */
export function setMediaOrigin(origin: string) {
  mediaOrigin = origin.replace(/\/$/, '');
}

export const coverUrl = (romId: string, version: number) =>
  `${mediaOrigin}/cover/${encodeURIComponent(romId)}?v=${version}`;
