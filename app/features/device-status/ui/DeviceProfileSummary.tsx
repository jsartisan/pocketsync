import { Dialog } from 'ui/components/Dialog';
import type { DeviceProfile, DeviceSystemProfile } from '@romie/device-profiles';

import type { SystemCode } from '@/types/system';
import { getSystemDisplayName } from '@/utils/systems';

export type DeviceProfileSummaryProps = { profile: DeviceProfile };

export function DeviceProfileSummary({ profile }: DeviceProfileSummaryProps) {
  const mappings = Object.entries(profile.systemMappings) as [SystemCode, DeviceSystemProfile][];

  return (
    <Dialog aria-label={`${profile.name} profile`} className="flex flex-col gap-4 text-sm">
      <div className="border-border border-b pb-2">
        <strong>Base Directory:</strong> {profile.romBasePath}
      </div>
      <div className="flex flex-col gap-2">
        <strong>System folder mappings:</strong>
        {mappings.map(([code, mapping]) => (
          <div key={code} className="flex items-center gap-2">
            <span className="min-w-32 font-medium">{getSystemDisplayName(code)}</span>→
            <code className="bg-muted rounded-sm px-1.5 py-0.5 text-xs">{mapping.folderName}</code>
          </div>
        ))}
      </div>
    </Dialog>
  );
}
