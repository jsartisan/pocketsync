import path from 'node:path';

import { getDatabaseBaseDir } from '@main/db';
import { settings } from '@main/db/queries';

/** `<library>/media`: the Emulation folder picked in Preferences, or the app data folder until then. */
export const getMediaRoot = () =>
  path.join(settings.get('libraryPath') ?? path.join(getDatabaseBaseDir(), 'library'), 'media');
