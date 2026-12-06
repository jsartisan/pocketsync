import { IconFilePlus } from '@tabler/icons-react';
import { Button } from 'ui/components/Button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from 'ui/components/Card';
import { Icon } from 'ui/components/Icon';

import { getSystemDisplayName } from '@/utils/systems';
import { SystemBadge } from '@/entities/rom/ui/SystemBadge';
import { useSystemFilesQuery } from '@/entities/emulator/hooks/useSystemFilesQuery';
import { useAddSystemFilesMutation } from '@/entities/emulator/hooks/useAddSystemFilesMutation';

import { SystemFileRow } from './SystemFileRow';

/**
 * The BIOS, keys and firmware the library's systems need. Files the user picks are copied into the
 * library's bios folder, where Pocketsync hands them to each emulator.
 */
export function SystemFilesCard() {
  const { data: systems = [] } = useSystemFilesQuery();
  const addFiles = useAddSystemFilesMutation();
  const handleAdd = () => addFiles.mutate();

  if (systems.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>System files</CardTitle>
        <CardDescription>
          BIOS, keys and firmware from your own consoles. Pocketsync keeps them in your library and
          gives each emulator what it needs. It never downloads them.
        </CardDescription>
        <CardAction>
          <Button
            size="sm"
            variant="outline"
            isPending={addFiles.isPending}
            isDisabled={addFiles.isPending}
            onPress={handleAdd}
          >
            <Icon icon={IconFilePlus} size="xs" />
            Add files…
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {systems.map(({ system, files }) => (
          <section key={system} className="flex flex-col gap-1">
            <h3 className="flex items-center gap-2 text-sm font-medium">
              <SystemBadge code={system} />
              {getSystemDisplayName(system)}
            </h3>
            <ul className="divide-border flex flex-col divide-y">
              {files.map((file) => (
                <SystemFileRow key={file.label} file={file} />
              ))}
            </ul>
          </section>
        ))}
      </CardContent>
    </Card>
  );
}
