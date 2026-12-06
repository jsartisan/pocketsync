import type { ElementType } from 'react';
import {
  IconAlertTriangle,
  IconArrowsExchange,
  IconBan,
  IconCheck,
  IconCircleMinus,
  IconCpu,
  IconInfoCircle,
  IconPlaylist,
  IconPhoto,
  IconX,
} from '@tabler/icons-react';

import type { BiosReport, EsdeReport, PlaylistReport, SyncStatus } from '@/types/electron-api';
import { describeSyncedSaves } from '@/entities/device/lib/saves-summary';
import { pluralize } from '@/utils/string.utils';

export type SyncSummaryMessage = { icon?: ElementType; text: string };

/** Sums up a finished sync in a few lines, grouping skipped files by reason. */
export function summarizeSync(status: SyncStatus): SyncSummaryMessage[] {
  const saves: SyncSummaryMessage[] = status.saves
    ? [{ icon: IconArrowsExchange, text: describeSyncedSaves(status.saves) }]
    : [];
  const esde = status.esde ? summarizeEsde(status.esde) : [];
  const playlists = status.playlists ? summarizePlaylists(status.playlists) : [];
  const bios = status.bios ? summarizeBios(status.bios) : [];
  return [...summarizeRoms(status), ...bios, ...playlists, ...esde, ...saves];
}

/** Says nothing when the device already had every BIOS file. */
function summarizeBios({ copied, error }: BiosReport): SyncSummaryMessage[] {
  const messages: SyncSummaryMessage[] = [];
  if (copied > 0) {
    messages.push({ icon: IconCpu, text: `Copied ${copied} BIOS ${pluralize(copied, 'file')}` });
  }
  if (error) messages.push({ icon: IconAlertTriangle, text: error });
  return messages;
}

function summarizePlaylists({ written, error }: PlaylistReport): SyncSummaryMessage[] {
  const messages: SyncSummaryMessage[] = [];
  if (written > 0) {
    messages.push({
      icon: IconPlaylist,
      text: `Wrote ${written} multi-disc ${pluralize(written, 'playlist')}`,
    });
  } else if (!error) {
    messages.push({ icon: IconPlaylist, text: 'Multi-disc playlists were already up to date' });
  }
  if (error) messages.push({ icon: IconAlertTriangle, text: error });
  return messages;
}

function summarizeEsde({ mediaCopied, gamelistsWritten, error }: EsdeReport): SyncSummaryMessage[] {
  const parts: string[] = [];
  if (mediaCopied > 0) {
    parts.push(`Copied ${mediaCopied} ${pluralize(mediaCopied, 'image')} to ES-DE`);
  }
  if (gamelistsWritten > 0) {
    parts.push(`updated ${gamelistsWritten} ES-DE ${pluralize(gamelistsWritten, 'gamelist')}`);
  }
  const line = parts.join(', ') || 'ES-DE media was already up to date';
  const messages: SyncSummaryMessage[] = [
    { icon: IconPhoto, text: line.charAt(0).toUpperCase() + line.slice(1) },
  ];
  if (error) messages.push({ icon: IconAlertTriangle, text: error });
  return messages;
}

function summarizeRoms(status: SyncStatus): SyncSummaryMessage[] {
  const total = status.totalFiles;
  const failed = status.filesFailed.length;

  const skippedByReason: Partial<Record<string, number>> = {};
  for (const skip of status.filesSkipped) {
    skippedByReason[skip.reason] = (skippedByReason[skip.reason] ?? 0) + 1;
  }

  const fileExists = skippedByReason.file_exists ?? 0;
  const unsupportedSystem = skippedByReason.unsupported_system ?? 0;
  const unsupportedFormat = skippedByReason.unsupported_format ?? 0;
  const driveDisconnected = skippedByReason.volume_unreachable ?? 0;
  const unsupported = unsupportedSystem + unsupportedFormat;
  const totalSkipped = fileExists + unsupported + driveDisconnected;
  const copied = total - totalSkipped - failed;

  if (total === 0) {
    return [{ icon: IconInfoCircle, text: 'No files found matching your criteria' }];
  }

  if (failed === total) {
    return [
      { icon: IconX, text: `All ${total} files failed to copy` },
      { text: 'No files were copied' },
    ];
  }

  if (totalSkipped === total) {
    const skipped: SyncSummaryMessage =
      fileExists === total
        ? { icon: IconCircleMinus, text: `Skipped all ${total} files (already exist)` }
        : unsupported === total
          ? { icon: IconAlertTriangle, text: `Skipped all ${total} files (unsupported)` }
          : { icon: IconCircleMinus, text: `Skipped all ${total} files` };
    return [skipped, { text: 'No new files to copy' }];
  }

  const messages: SyncSummaryMessage[] = [];

  if (copied > 0) messages.push({ icon: IconCheck, text: `Copied ${copied} files` });
  if (fileExists > 0) {
    messages.push({ icon: IconCircleMinus, text: `Skipped ${fileExists} (already exist)` });
  }
  if (unsupportedSystem > 0) {
    messages.push({
      icon: IconAlertTriangle,
      text: `Skipped ${unsupportedSystem} (unsupported system)`,
    });
  }
  if (unsupportedFormat > 0) {
    messages.push({
      icon: IconAlertTriangle,
      text: `Skipped ${unsupportedFormat} (unsupported extension)`,
    });
  }
  if (driveDisconnected > 0) {
    messages.push({ icon: IconBan, text: `Skipped ${driveDisconnected} (drive not connected)` });
  }
  if (failed > 0) {
    messages.push({ icon: IconX, text: `${failed} failed to copy` });
    return messages;
  }

  if (totalSkipped === 0) {
    messages.push({ text: 'All files copied successfully' });
  } else if (fileExists > 0 && unsupported + driveDisconnected === 0) {
    messages.push({ text: 'All files processed successfully' });
  } else if (driveDisconnected > 0) {
    messages.push({ text: 'Reconnect the drive and sync again to copy the rest' });
  } else if (unsupported > 0) {
    messages.push({ text: 'Check device profile for unsupported files' });
  }

  return messages;
}
