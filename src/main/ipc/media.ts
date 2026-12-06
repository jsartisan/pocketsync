import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { BrowserWindow, dialog, ipcMain, net, protocol } from 'electron';
import type { IpcMainInvokeEvent, OpenDialogOptions } from 'electron';

import { getDatabaseBaseDir } from '@main/db';
import { integrations, roms, settings } from '@main/db/queries';
import { listRoms } from '@main/roms/romDatabase';
import { downloadLibraryMedia, listCovers, mediaFilePath } from '@main/media/mediaLibrary';
import { createSteamGridDbClient } from '@main/media/steamgriddb';
import { getMediaRoot } from '@main/media/mediaRoot';
import type { Rom } from '@/types/rom';
import type { MediaDownloadStatus, SteamGridDbKeySource } from '@/types/media';

export const MEDIA_SCHEME = 'pocketsync-media';

const getCacheDir = () => path.join(getDatabaseBaseDir(), 'cache', 'libretro-thumbnails');

const BUILT_IN_STEAMGRIDDB_KEY = __STEAMGRIDDB_API_KEY__;

let running: Promise<unknown> | null = null;

/** Chromium's network stack, so downloads follow the system proxy settings. */
const netFetch: typeof fetch = (input, init) =>
  net.fetch(input instanceof URL ? input.toString() : input, init);

async function downloadFor(roms: Rom[], onProgress: (status: MediaDownloadStatus) => void) {
  const apiKey = (await integrations.getSteamGridDbApiKey()) ?? (BUILT_IN_STEAMGRIDDB_KEY || null);
  return downloadLibraryMedia(
    roms,
    { mediaRoot: getMediaRoot(), cacheDir: getCacheDir() },
    onProgress,
    { fetchImpl: netFetch, steam: apiKey ? createSteamGridDbClient(apiKey, netFetch) : undefined }
  );
}

function downloadMedia(event: IpcMainInvokeEvent) {
  if (running) return running;
  const sender = event.sender;
  running = (async () =>
    downloadFor(await listRoms(), (status) => {
      if (!sender.isDestroyed()) sender.send('media:progress', status);
    }))().finally(() => {
    running = null;
  });
  return running;
}

async function downloadRomMedia(_: IpcMainInvokeEvent, romId: unknown) {
  const rom = (await listRoms()).find((r) => r.id === romId);
  if (!rom) throw new Error(`No ROM with id ${String(romId)}`);
  const status = await downloadFor([rom], () => {});
  return status.found === 1;
}

async function chooseLibraryPath(event: IpcMainInvokeEvent) {
  const window = BrowserWindow.fromWebContents(event.sender);
  const options: OpenDialogOptions = {
    title: 'Choose your library folder',
    message: 'Pick the Emulation folder on your library drive.',
    properties: ['openDirectory', 'createDirectory'],
  };
  const result = window
    ? await dialog.showOpenDialog(window, options)
    : await dialog.showOpenDialog(options);
  if (result.canceled || !result.filePaths[0]) return null;
  settings.set('libraryPath', result.filePaths[0]);
  return result.filePaths[0];
}

/** Must run before the app is ready, so the renderer may load `pocketsync-media://` images. */
export function registerMediaScheme() {
  protocol.registerSchemesAsPrivileged([
    { scheme: MEDIA_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ]);
}

/** Serves `pocketsync-media://cover/<rom id>` from the library's media folder. */
function handleMediaRequest(request: Request) {
  const { host, pathname } = new URL(request.url);
  const rom =
    host === 'cover' ? (roms.findById(decodeURIComponent(pathname.slice(1))) as Rom | null) : null;
  if (!rom) return new Response(null, { status: 404 });
  return net.fetch(pathToFileURL(mediaFilePath(getMediaRoot(), rom, 'covers')).toString());
}

export function registerMediaIpc() {
  protocol.handle(MEDIA_SCHEME, handleMediaRequest);
  ipcMain.handle('media:download', downloadMedia);
  ipcMain.handle('media:downloadRom', downloadRomMedia);
  ipcMain.handle('media:covers', async () => listCovers(await listRoms(), getMediaRoot()));
  ipcMain.handle('media:chooseLibraryPath', chooseLibraryPath);
  ipcMain.handle('media:steamGridDbKeySource', async (): Promise<SteamGridDbKeySource> => {
    if (await integrations.getSteamGridDbApiKey()) return 'user';
    return BUILT_IN_STEAMGRIDDB_KEY ? 'built-in' : 'none';
  });
  ipcMain.handle('media:setSteamGridDbKey', (_, apiKey: unknown) => {
    if (typeof apiKey !== 'string' || !/^[A-Za-z0-9]{16,}$/.test(apiKey.trim())) {
      throw new Error('That does not look like a SteamGridDB API key.');
    }
    return integrations.setSteamGridDbApiKey(apiKey.trim());
  });
  ipcMain.handle('media:removeSteamGridDbKey', () => integrations.removeSteamGridDbApiKey());
}
