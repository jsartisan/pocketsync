import { useState } from 'react';
import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';
import { Button } from 'ui/components/Button';
import { IconFile, IconFolderSearch, IconRefresh } from '@tabler/icons-react';

import { getAllSupportedExtensions } from '@/utils/systems';
import { useRefreshRomsMutation, useScanRomsMutation } from '@/entities/rom/hooks/useRomMutations';

import { ImportResults } from './ImportResults';
import { MissingEmulatorsNotice } from './MissingEmulatorsNotice';
import { summarizeImport, type ImportSummary } from '../model/import-summary';
import { resetImportProgress, useImportProgressFile } from '../model/import-progress';

const supportedExtensions = getAllSupportedExtensions().join(', ');

/** Scans a folder into the library, shows live progress, then what was added, skipped, and failed. */
export function RomImportPanel() {
  const scan = useScanRomsMutation();
  const refresh = useRefreshRomsMutation();
  const currentFile = useImportProgressFile();
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  const isBusy = scan.isPending || refresh.isPending;

  const handleScan = () => {
    setSummary(null);
    resetImportProgress();
    scan.mutate(undefined, { onSuccess: (result) => setSummary(summarizeImport(result)) });
  };
  const handleRefresh = () =>
    refresh.mutate(undefined, {
      onSuccess: () =>
        toast.success('Library Refreshed', {
          description: 'ROM file availability has been updated.',
        }),
    });

  const renderContent = () => {
    if (scan.isPending) {
      return (
        <div className="mt-8 flex items-center gap-1">
          {currentFile ? (
            <>
              <Icon icon={IconFile} size="sm" />
              Processing {currentFile}...
            </>
          ) : (
            'Preparing files...'
          )}
        </div>
      );
    }
    if (summary) {
      return (
        <>
          <MissingEmulatorsNotice />
          <ImportResults summary={summary} />
        </>
      );
    }
    return null;
  };

  return (
    <div>
      <div className="flex gap-3">
        <Button size="lg" isPending={scan.isPending} isDisabled={isBusy} onPress={handleScan}>
          <Icon icon={IconFolderSearch} size="sm" />
          {scan.isPending ? 'Scanning directory...' : 'Scan folder'}
        </Button>
        <Button
          size="lg"
          variant="secondary"
          isPending={refresh.isPending}
          isDisabled={isBusy}
          onPress={handleRefresh}
        >
          <Icon icon={IconRefresh} size="sm" />
          Refresh Library
        </Button>
      </div>
      <p className="text-muted-foreground mt-1.5 max-w-xs text-sm">
        <strong>Supported file extensions:</strong> {supportedExtensions}
      </p>
      {renderContent()}
    </div>
  );
}
