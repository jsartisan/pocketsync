import logger from 'electron-log/main';
import { BrowserWindow } from 'electron';
import path from 'path';
import fs from 'fs/promises';
import { processRomFile } from './romImport';
import { MAX_BUFFERED_ROM_SIZE, readRomFromSevenZip, readRomFromZip } from './romArchive';
import { classifyRomFile, getSwitchContentKind, getSystemForFolder } from '@/utils/systems';
import { RomProcessingError } from '@/errors';

import type { PathLike } from 'node:fs';
import type { ImportStatus } from '@/types/electron-api';
import type { SystemCode } from '@/types/system';

interface ScanResult {
  processed: number;
  errors: RomProcessingError[];
  skipped: string[];
}

const TEXT_SNIFF_LENGTH = 1024;
const log = logger.scope('rom-scan');

/**
 * Scans a folder tree for ROMs. A folder named after a system (`switch`, `ps2`, `gamecube`)
 * sets the system for everything below it until a deeper system folder overrides it.
 */
export async function processRomDirectory(
  dirPath: PathLike,
  folderSystem: SystemCode | null = getSystemForFolder(path.basename(dirPath.toString()))
): Promise<ScanResult> {
  log.debug(`Scanning for ROMs in ${dirPath}`);
  const results: ScanResult = { processed: 0, errors: [], skipped: [] };

  let files;
  try {
    files = await fs.readdir(dirPath);
  } catch (error) {
    const dirError = new RomProcessingError(
      `Failed to read directory`,
      dirPath.toString(),
      error instanceof Error ? error.message : 'Unknown error',
      error instanceof Error ? error : undefined
    );
    results.errors.push(dirError);
    return results;
  }

  for (const file of files) {
    const subResults = await processFile(dirPath, file, folderSystem);

    results.processed += subResults.processed;
    results.errors.push(...subResults.errors);
    results.skipped.push(...subResults.skipped);
  }

  return results;
}

//= Helpers ==

async function processFile(
  dirPath: PathLike,
  filename: string,
  folderSystem: SystemCode | null
): Promise<ScanResult> {
  const fullPath = path.join(dirPath.toString(), filename);

  try {
    if (filename.startsWith('.')) {
      return { processed: 0, errors: [], skipped: [] };
    }

    const fileStats = await fs.stat(fullPath);

    if (fileStats.isDirectory()) {
      return await processRomDirectory(fullPath, getSystemForFolder(filename) ?? folderSystem);
    }

    if (!fileStats.isFile()) {
      return { processed: 0, errors: [], skipped: [] };
    }

    const ext = path.extname(filename).toLowerCase();
    if (ext === '.7z') {
      emitProgress({ currentFile: filename });
      return await processSevenZipFile(fullPath, folderSystem);
    }
    // Arcade romsets are zips of many chip dumps, so an arcade folder imports the zip itself.
    if (ext === '.zip' && folderSystem !== 'arcade') {
      emitProgress({ currentFile: filename });
      const result = await processZipFile(fullPath, folderSystem);

      // A zip with no ROM inside falls through only outside console folders, where it may be
      // an arcade set. This still lets random zips there be treated as ROMs.
      if (result.skipped.length === 0 || folderSystem) {
        return result;
      }
    }

    const system = classifyRomFile(filename, folderSystem);
    if (!system) {
      log.debug('Skipping unsupported file', filename);
      return { processed: 0, errors: [], skipped: [fullPath] };
    }

    if (system === 'switch' && getSwitchContentKind(filename) !== 'base') {
      log.info('Skipping Switch update or DLC', filename);
      return { processed: 0, errors: [], skipped: [fullPath] };
    }

    emitProgress({ currentFile: filename });

    let fileBuffer: Buffer | undefined;
    if (fileStats.size <= MAX_BUFFERED_ROM_SIZE) {
      fileBuffer = await fs.readFile(fullPath);

      if (isPlainText(fileBuffer)) {
        log.debug('Skipping text file with a ROM extension', filename);
        return { processed: 0, errors: [], skipped: [fullPath] };
      }
    }

    await processRomFile(
      {
        sourcePath: fullPath,
        romBuffer: fileBuffer,
        romFilename: filename,
        filename,
        isArchive: false,
      },
      system
    );

    return { processed: 1, errors: [], skipped: [] };
  } catch (error) {
    const romError =
      error instanceof RomProcessingError
        ? error
        : new RomProcessingError(
            `Failed to process ROM: ${filename}`,
            fullPath,
            error instanceof Error ? error.message : 'Unknown error',
            error instanceof Error ? error : undefined
          );

    return {
      processed: 0,
      errors: [romError],
      skipped: [],
    };
  }
}

async function processSevenZipFile(
  archivePath: string,
  folderSystem: SystemCode | null
): Promise<ScanResult> {
  log.debug(`Checking for ROMs in ${archivePath}`);

  try {
    const romFile = await readRomFromSevenZip(archivePath, folderSystem);

    if (!romFile) {
      log.warn(`No ROM files found in 7z: ${archivePath}`);
      return { processed: 0, errors: [], skipped: [archivePath] };
    }

    const system = classifyRomFile(romFile.romFilename, folderSystem);
    if (!system) {
      return { processed: 0, errors: [], skipped: [archivePath] };
    }

    await processRomFile(romFile, system);

    return { processed: 1, errors: [], skipped: [] };
  } catch (error) {
    log.error(`Error processing zip file ${archivePath}:`, error);
    const sevenZipError =
      error instanceof RomProcessingError
        ? error
        : new RomProcessingError(
            `Failed to process 7z file`,
            archivePath,
            error instanceof Error ? error.message : 'Unknown error',
            error instanceof Error ? error : undefined
          );

    return { processed: 0, errors: [sevenZipError], skipped: [] };
  }
}

async function processZipFile(
  zipPath: string,
  folderSystem: SystemCode | null
): Promise<ScanResult> {
  log.debug(`Checking for ROMs in ${zipPath}`);

  try {
    const romFile = await readRomFromZip(zipPath, folderSystem);

    if (!romFile) {
      log.warn(`No ROM files found in zip: ${zipPath}`);
      return { processed: 0, errors: [], skipped: [zipPath] };
    }

    const system = classifyRomFile(romFile.romFilename, folderSystem);
    if (!system) {
      return { processed: 0, errors: [], skipped: [zipPath] };
    }

    await processRomFile(romFile, system);

    return { processed: 1, errors: [], skipped: [] };
  } catch (error) {
    log.error(`Error processing zip file ${zipPath}:`, error);
    const zipError =
      error instanceof RomProcessingError
        ? error
        : new RomProcessingError(
            `Failed to process zip file`,
            zipPath,
            error instanceof Error ? error.message : 'Unknown error',
            error instanceof Error ? error : undefined
          );

    return { processed: 0, errors: [zipError], skipped: [] };
  }
}

function emitProgress(progress: ImportStatus) {
  const mainWindow = BrowserWindow.getAllWindows()[0];
  mainWindow?.webContents.send('rom:import-progress', progress);
}

function isPlainText(buffer: Buffer): boolean {
  const sample = buffer.subarray(0, TEXT_SNIFF_LENGTH);
  if (sample.length === 0) return false;

  for (const byte of sample) {
    const isControl = byte < 0x20 && byte !== 0x09 && byte !== 0x0a && byte !== 0x0d;
    if (isControl) return false;
  }

  return true;
}
