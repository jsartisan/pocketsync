import { useState } from 'react';
import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';
import { Button } from 'ui/components/Button';
import { Spinner } from 'ui/components/Spinner';
import { IconFolderSearch, IconRefresh } from '@tabler/icons-react';
import { Disclosure, DisclosureHeader, DisclosurePanel } from 'ui/components/Disclosure';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'ui/components/Card';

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
        toast.success('Library checked', {
          description: 'Games whose files are missing are marked as unavailable.',
        }),
    });

  const renderStatus = () => {
    if (scan.isPending) {
      return (
        <div
          role="status"
          className="bg-muted/50 flex min-w-0 items-center gap-2 rounded-lg px-3 py-2.5 text-sm"
        >
          <Spinner size="sm" className="shrink-0" />
          <span className="flex min-w-0 flex-col">
            <span className="font-medium">Scanning for games</span>
            <span className="text-muted-foreground truncate text-xs">
              {currentFile || 'Reading folders…'}
            </span>
          </span>
        </div>
      );
    }
    if (!summary) return null;
    return (
      <>
        <ImportResults summary={summary} />
        <MissingEmulatorsNotice />
      </>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add games</CardTitle>
        <CardDescription>
          Pick your Emulation folder, its roms folder, or any folder of games. Pocketsync files each
          game under its system and passes over BIOS files, saves and emulator data.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button size="lg" isPending={scan.isPending} isDisabled={isBusy} onPress={handleScan}>
            <Icon icon={IconFolderSearch} size="sm" />
            {scan.isPending ? 'Scanning…' : 'Choose a folder'}
          </Button>
          <Button
            size="lg"
            variant="outline"
            isPending={refresh.isPending}
            isDisabled={isBusy}
            onPress={handleRefresh}
          >
            <Icon icon={IconRefresh} size="sm" />
            Check for missing files
          </Button>
        </div>
        {renderStatus()}
        <Disclosure>
          <DisclosureHeader>Which files are supported?</DisclosureHeader>
          <DisclosurePanel>
            <p className="text-muted-foreground text-xs leading-relaxed">{supportedExtensions}</p>
            <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
              Zip and 7z archives holding one game are imported too. Arcade sets go in an arcade,
              mame or fbneo folder.
            </p>
          </DisclosurePanel>
        </Disclosure>
      </CardContent>
    </Card>
  );
}
