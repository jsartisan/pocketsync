import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { BrowserWindow, dialog, ipcMain, net, protocol } from 'electron';
import type { IpcMainInvokeEvent, OpenDialogOptions } from 'electron';

import { getDatabaseBaseDir } from '@main/db';
import { roms, settings } from '@main/db/queries';
import { listRoms } from '@main/roms/romDatabase';
import { downloadLibraryMedia, listCovers, mediaFilePath } from '@main/media/mediaLibrary';
import type { Rom } from '@/types/rom';

export const MEDIA_SCHEME = 'pocketsync-media';

/** The Emulation folder the user picked in Preferences, or the app data folder until then. */
const getMediaRoot = () =>
  path.join(settings.get('libraryPath') ?? path.join(getDatabaseBaseDir(), 'library'), 'media');

const getCacheDir = () => path.join(getDatabaseBaseDir(), 'cache', 'libretro-thumbnails');

let running: Promise<unknown> | null = null;

async function downloadMedia(event: IpcMainInvokeEvent) {
  if (running) return running;
  const sender = event.sender;
  running = listRoms()
    .then((all) =>
      downloadLibraryMedia(
        all,
        { mediaRoot: getMediaRoot(), cacheDir: getCacheDir() },
        (status) => {
          if (!sender.isDestroyed()) sender.send('media:progress', status);
        },
        // Chromium's network stack, so downloads follow the system proxy settings.
        (input, init) => net.fetch(input instanceof URL ? input.toString() : input, init)
      )
    )
    .finally(() => {
      running = null;
    });
  return running;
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
  ipcMain.handle('media:covers', async () => listCovers(await listRoms(), getMediaRoot()));
  ipcMain.handle('media:chooseLibraryPath', chooseLibraryPath);
}
