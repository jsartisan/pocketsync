import { Icon } from 'ui/components/Icon';
import { IconCircleMinus, IconX } from '@tabler/icons-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'ui/components/Card';

import type { SyncFailReason, SyncSkipReason } from '@/types/electron-api';

export type SyncResultsCardProps = {
  filesFailed: readonly SyncFailReason[];
  filesSkipped: readonly SyncSkipReason[];
};

export function SyncResultsCard({ filesFailed, filesSkipped }: SyncResultsCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sync Results</CardTitle>
        <CardDescription>Every single problem, because you asked for it.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col">
        {filesFailed.map((failure) => (
          <div key={failure.rom.id} className="flex items-center gap-3 p-2">
            <Icon icon={IconX} size="sm" className="text-destructive shrink-0" />
            <span className="min-w-48 font-medium">{failure.rom.displayName}</span>
            <span className="text-muted-foreground text-sm">{failure.error.message}</span>
          </div>
        ))}
        {filesSkipped.map((skip) => (
          <div key={skip.rom.id} className="flex items-center gap-3 p-2">
            <Icon icon={IconCircleMinus} size="sm" className="text-warning shrink-0" />
            <span className="min-w-48 font-medium">{skip.rom.displayName}</span>
            <span className="text-muted-foreground text-sm">{skip.details}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
