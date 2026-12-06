import logger from 'electron-log/main';
import { app, BrowserWindow } from 'electron';
import yauzl from 'yauzl';
import path from 'path';
import fs from 'fs/promises';
import Seven from 'node-7z';
import { processRomFile } from './romImport';
import { get7zBinaryPath } from '@main/utils/zip.utils';
import { classifyRomFile, getSwitchContentKind, getSystemForFolder } from '@/utils/systems';
import { RomProcessingError } from '@/errors';

import type { PathLike } from 'node:fs';
import type { ImportStatus } from '@/types/electron-api';
import type { RomFile } from '@/types/rom';
import type { SystemCode } from '@/types/system';

interface ScanResult {
  processed: number;
  errors: RomProcessingError[];
  skipped: string[];
}

const SEVEN_ZIP_PATH = get7zBinaryPath();
// Cartridge-sized ROMs are read into memory for RetroAchievements hashing. Anything larger
// (disc images, Switch cartridges) is hashed from disk and must not be held in a Buffer.
const MAX_BUFFERED_ROM_SIZE = 64 * 1024 * 1024;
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

async function listRomEntriesInSevenZip(
  archivePath: string,
  folderSystem: SystemCode | null
): Promise<{ file: string; size: number }[]> {
  return new Promise((resolve, reject) => {
    const listStream = Seven.list(archivePath, {
      $bin: SEVEN_ZIP_PATH,
    });

    const romEntries: { file: string; size: number }[] = [];

    listStream.on('data', (data) => {
      const file = data.file;
      if (classifyRomFile(file, folderSystem)) {
        log.debug(`Found ROM in 7z: ${file}`);
        romEntries.push({ file, size: data.size ?? 0 });
      }
    });

    listStream.on('end', () => {
      resolve(romEntries);
    });

    listStream.on('error', (error) => {
      log.error(`Error listing 7z file ${archivePath}:`, error);
      reject(
        new RomProcessingError(
          `Failed to list 7z file contents`,
          archivePath,
          error instanceof Error ? error.message : 'Unknown error',
          error instanceof Error ? error : undefined
        )
      );
    });
  });
}

async function readRomFromSevenZip(
  archivePath: string,
  folderSystem: SystemCode | null
): Promise<RomFile | null> {
  const romEntries = await listRomEntriesInSevenZip(archivePath, folderSystem);

  // No ROM files found
  if (romEntries.length === 0) {
    log.warn(`No ROM files found in 7z: ${archivePath}`);
    return null;
  }

  // Multiple ROMs found
  if (romEntries.length > 1) {
    throw new RomProcessingError(
      `Multiple ROMs found in 7z file`,
      archivePath,
      `Found multiple ROM files in 7z file.`
    );
  }

  const { file: romEntry, size: romSize } = romEntries[0];

  if (romSize > MAX_BUFFERED_ROM_SIZE) {
    throw new RomProcessingError(
      'Large ROMs in archives are not supported',
      archivePath,
      'Please extract ROMs over 64 MB before importing. They are too large to efficiently process from archives.'
    );
  }

  // Now extract the single cartridge ROM
  return new Promise((resolve, reject) => {
    const extractDir = path.join(app.getPath('temp'), `rom-${Date.now().toString()}`);
    const cleanTempDir = () => fs.rm(extractDir, { recursive: true, force: true }).catch(() => {});

    const extractStream = Seven.extractFull(archivePath, extractDir, {
      $bin: SEVEN_ZIP_PATH,
    });

    extractStream.on('end', async () => {
      const fullPath = path.join(extractDir, romEntry);

      try {
        const romBuffer = await fs.readFile(fullPath);
        resolve({
          sourcePath: archivePath,
          filename: path.basename(archivePath),
          romFilename: path.basename(romEntry),
          romBuffer,
          isArchive: true,
        });
      } catch (error) {
        log.error(`Error reading extracted ROM from 7z:`, error);
        reject(
          new RomProcessingError(
            `Failed to read extracted ROM from 7z`,
            archivePath,
            error instanceof Error ? error.message : 'Unknown error',
            error instanceof Error ? error : undefined
          )
        );
      } finally {
        cleanTempDir();
      }
    });

    extractStream.on('error', (error) => {
      log.error(`Error extracting 7z file ${archivePath}:`, error);
      cleanTempDir();
      reject(
        new RomProcessingError(
          `Failed to extract 7z file`,
          archivePath,
          error instanceof Error ? error.message : 'Unknown error',
          error instanceof Error ? error : undefined
        )
      );
    });
  });
}

/**
 * Enforces 1-ROM-per-zip constraint to maintain clean sync architecture.
 * Multiple ROMs in one zip would create mapping issues when syncing to devices
 * since each ROM entry needs a unique file path reference.
 */
async function readRomFromZip(
  zipPath: string,
  folderSystem: SystemCode | null
): Promise<RomFile | null> {
  return new Promise((resolve, reject) => {
    let romFileName: string | null = null;
    let romBuffer: Buffer | null = null;

    yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
      if (err) {
        log.error(`Failed to open zip file ${zipPath}:`, err);

        reject(new RomProcessingError(`Failed to open zip file`, zipPath, err.message, err));
        return;
      }

      zipfile.readEntry();

      zipfile.on('entry', (entry) => {
        log.debug(`Processing zip entry: ${entry.fileName}`);
        // Directory file names end with '/' so skip them since we only care about files.
        if (/\/$/.test(entry.fileName)) {
          log.debug('Skipping directory', entry.fileName);
          zipfile.readEntry();
          return;
        }

        if (classifyRomFile(entry.fileName, folderSystem)) {
          log.debug(`Found rom file in zip: ${entry.fileName}`);

          if (romBuffer) {
            // Already found a ROM, so this is a violation of the 1-ROM-per-zip rule.
            reject(
              new RomProcessingError(
                `Multiple ROMs found in zip file`,
                zipPath,
                `Found multiple ROM files in zip file.`
              )
            );
            zipfile.close();
            return;
          }
          if (entry.uncompressedSize > MAX_BUFFERED_ROM_SIZE) {
            reject(
              new RomProcessingError(
                'Large ROMs in archives are not supported',
                zipPath,
                'Please extract ROMs over 64 MB before importing. They are too large to efficiently process from archives.'
              )
            );
            return;
          }

          zipfile.openReadStream(entry, (err, readStream) => {
            log.debug('Starting read stream for', entry.fileName);
            if (err) {
              reject(
                new RomProcessingError(
                  `Failed to open read stream for ROM in zip`,
                  zipPath,
                  err.message,
                  err
                )
              );
              return;
            }

            const chunks: Buffer[] = [];
            readStream.on('data', (chunk) => chunks.push(chunk));
            readStream.on('end', function () {
              log.debug(`Read stream completed for: ${entry.fileName}`);
              romFileName = entry.fileName;
              romBuffer = Buffer.concat(chunks);
              zipfile.readEntry();
            });
            readStream.on('error', (err) => {
              log.error(`Error decompressing ROM from zip ${zipPath}:`, err);
              reject(
                new RomProcessingError(
                  `Failed to decompress ROM from zip`,
                  zipPath,
                  err.message,
                  err
                )
              );
              zipfile.close();
            });
          });
        } else {
          zipfile.readEntry();
        }
      });

      zipfile.on('error', (err) => {
        log.error(`Zip parsing error for ${zipPath}:`, err);
        reject(new RomProcessingError(`Zip file parsing failed`, zipPath, err.message, err));
      });

      zipfile.on('end', () => {
        log.debug(`Zip processing completed. ROM found: ${romFileName || 'none'}`);
        if (romBuffer && romFileName) {
          resolve({
            sourcePath: zipPath,
            filename: path.basename(zipPath),
            romFilename: romFileName,
            romBuffer,
            isArchive: true,
          });
        } else {
          resolve(null);
        }
      });
    });
  });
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
