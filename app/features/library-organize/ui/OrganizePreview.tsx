import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconFolderCheck } from '@tabler/icons-react';

import type { OrganizePlan } from '@/types/organize';

import { OrganizeMoveList } from './OrganizeMoveList';
import { OrganizeFileList } from './OrganizeFileList';
import { countPlan, describePlan } from '../model/organize-plan';

export type OrganizePreviewProps = {
  plan: OrganizePlan;
  isApplying: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** What Organize would move, for the user to confirm before any file changes. */
export function OrganizePreview({ plan, isApplying, onConfirm, onCancel }: OrganizePreviewProps) {
  const { files } = countPlan(plan);
  const left = plan.left.map((item) => ({ key: item.path, label: item.path, detail: item.reason }));
  const unknown = plan.unknown.map((path) => ({ key: path, label: path }));
  const unknownTitle =
    plan.unknownCount > plan.unknown.length
      ? `${plan.unknownCount} files it doesn't recognise stay put (first ${plan.unknown.length} shown)`
      : `${plan.unknownCount} ${plan.unknownCount === 1 ? 'file' : 'files'} it doesn't recognise stay put`;

  return (
    <div className="mt-4">
      <p className="text-sm font-medium">{describePlan(plan)}</p>
      {plan.units.length > 0 ? (
        <div className="mt-3">
          <OrganizeMoveList units={plan.units} />
        </div>
      ) : null}
      <OrganizeFileList title="Left where they are" items={left} />
      <OrganizeFileList title={unknownTitle} items={unknown} />
      <div className="mt-4 flex gap-3">
        {plan.units.length > 0 ? (
          <Button isPending={isApplying} onPress={onConfirm}>
            <Icon icon={IconFolderCheck} size="sm" />
            Move {files} {files === 1 ? 'file' : 'files'}
          </Button>
        ) : null}
        <Button variant="secondary" isDisabled={isApplying} onPress={onCancel}>
          {plan.units.length > 0 ? 'Cancel' : 'Close'}
        </Button>
      </div>
    </div>
  );
}
