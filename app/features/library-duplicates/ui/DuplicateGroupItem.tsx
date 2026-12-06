import { Radio, RadioGroup } from 'ui/components/RadioGroup';

import { formatBytes } from '@/utils/number.utils';
import { SystemBadge } from '@/entities/rom/ui/SystemBadge';

import type { DuplicateGroup } from '../model/duplicate-groups';

export type DuplicateGroupItemProps = {
  group: DuplicateGroup;
  isDisabled: boolean;
  onKeepChange: (groupKey: string, romId: string) => void;
};

/** One game's copies, with the one to keep selected. */
export function DuplicateGroupItem({ group, isDisabled, onKeepChange }: DuplicateGroupItemProps) {
  const copies = [group.keep, ...group.extras].sort((a, b) => a.filename.localeCompare(b.filename));
  const handleChange = (romId: string) => onKeepChange(group.key, romId);

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="mb-2 flex items-center gap-2">
        <SystemBadge code={group.keep.system} />
        <span className="text-sm font-semibold">{group.title}</span>
      </div>
      <RadioGroup
        aria-label={`Copy of ${group.title} to keep`}
        value={group.keep.id}
        onChange={handleChange}
        isDisabled={isDisabled}
      >
        {copies.map((rom) => (
          <Radio key={rom.id} value={rom.id}>
            <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
              <span className="font-mono text-xs break-all">{rom.filename}</span>
              <span className="text-muted-foreground text-xs">
                {rom.id === group.keep.id ? 'Keep' : 'Extra'}, {formatBytes(rom.size)}
              </span>
            </span>
          </Radio>
        ))}
      </RadioGroup>
    </li>
  );
}
