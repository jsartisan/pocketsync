import { useMutation } from '@tanstack/react-query';

import type { ApiResult } from '@/types/electron-api';

/** Shows the main process's `userMessage` when it has one, otherwise `fallback`. */
async function unwrap<T>(request: () => Promise<ApiResult<T>>, fallback: string): Promise<T> {
  let result: ApiResult<T>;
  try {
    result = await request();
  } catch (error) {
    throw new Error(fallback, { cause: error });
  }
  if (!result.success) throw new Error(result.userMessage ?? fallback, { cause: result.error });
  return result.data;
}

export const useExportDatabaseBackupMutation = () =>
  useMutation({
    mutationFn: () => unwrap(() => window.db.exportBackup(), 'Failed to export database backup.'),
  });

export const useImportDatabaseBackupMutation = () =>
  useMutation({
    mutationFn: () => unwrap(() => window.db.importBackup(), 'Failed to restore database backup.'),
  });

export const useResetDatabaseMutation = () =>
  useMutation({
    mutationFn: () => unwrap(() => window.db.reset(), 'Failed to reset database.'),
  });

export const useExportLogsMutation = () =>
  useMutation({
    mutationFn: () => unwrap(() => window.diagnostics.exportLogs(), 'Failed to export logs.'),
  });
