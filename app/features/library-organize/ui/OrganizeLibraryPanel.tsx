import { useState } from 'react';
import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';
import { Button } from 'ui/components/Button';
import { Checkbox } from 'ui/components/Checkbox';
import { IconArrowBackUp, IconFolderOpen, IconListSearch } from '@tabler/icons-react';

import type { OrganizePlan } from '@/types/organize';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';
import { useChooseLibraryPathMutation } from '@/entities/rom/hooks/useMediaMutations';
import {
  useApplyOrganizeMutation,
  useLastOrganizeQuery,
  usePlanOrganizeMutation,
  useUndoOrganizeMutation,
} from '@/entities/rom/hooks/useOrganizeLibrary';

import { OrganizePreview } from './OrganizePreview';
import { OrganizeFileList } from './OrganizeFileList';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/**
 * Moves the library folder's games into `roms/<system>/`, BIOS files into `bios/` and saves into
 * `saves/`, after the user has seen every move. The last run can be undone.
 */
export function OrganizeLibraryPanel() {
  const { data: settings } = useAppSettingsQuery();
  const { data: last } = useLastOrganizeQuery();
  const chooseLibraryPath = useChooseLibraryPathMutation();
  const planOrganize = usePlanOrganizeMutation();
  const applyOrganize = useApplyOrganizeMutation();
  const undoOrganize = useUndoOrganizeMutation();
  const [rename, setRename] = useState(false);
  const [plan, setPlan] = useState<OrganizePlan | null>(null);
  const [failed, setFailed] = useState<{ key: string; label: string; detail: string }[]>([]);

  const handleChooseLibraryPath = () => chooseLibraryPath.mutate();
  const handlePreview = () => {
    setFailed([]);
    planOrganize.mutate(rename, { onSuccess: setPlan });
  };
  const handleCancel = () => setPlan(null);
  const handleConfirm = () => {
    if (!plan) return;
    applyOrganize.mutate(plan.id, {
      onSuccess: (result) => {
        setPlan(null);
        setFailed(
          result.failed.map((item) => ({ key: item.path, label: item.path, detail: item.reason }))
        );
        toast.success('Library organized', {
          description: `Moved ${result.movedUnits} ${result.movedUnits === 1 ? 'item' : 'items'} (${result.movedFiles} files).`,
        });
      },
    });
  };
  const handleUndo = () =>
    undoOrganize.mutate(undefined, {
      onSuccess: (result) => {
        setFailed(
          result.skipped.map((path) => ({ key: path, label: path, detail: 'Not restored' }))
        );
        toast.success('Organize undone', {
          description: `Put ${result.restored} ${result.restored === 1 ? 'file' : 'files'} back.`,
        });
      },
    });

  const isBusy = planOrganize.isPending || applyOrganize.isPending || undoOrganize.isPending;

  const renderFolder = () => {
    if (!settings?.libraryPath) {
      return (
        <div className="mt-3">
          <Button
            variant="secondary"
            isPending={chooseLibraryPath.isPending}
            onPress={handleChooseLibraryPath}
          >
            <Icon icon={IconFolderOpen} size="sm" />
            Choose library folder
          </Button>
        </div>
      );
    }
    return (
      <>
        <p className="mt-3 font-mono text-xs break-all">{settings.libraryPath}</p>
        <div className="mt-3">
          <Checkbox
            isSelected={rename}
            onChange={setRename}
            isDisabled={isBusy || plan !== null}
            className="items-start"
          >
            <span className="flex flex-col gap-1">
              <span className="leading-tight">Tidy file names</span>
              <span className="text-muted-foreground text-xs leading-snug font-normal">
                Pokemon_Red_(U)_[!].gb becomes Pokemon Red (USA).gb. Its cover and saves are renamed
                with it.
              </span>
            </span>
          </Checkbox>
        </div>
        {plan ? null : (
          <div className="mt-4 flex gap-3">
            <Button isPending={planOrganize.isPending} isDisabled={isBusy} onPress={handlePreview}>
              <Icon icon={IconListSearch} size="sm" />
              Preview changes
            </Button>
            {last ? (
              <Button
                variant="secondary"
                isPending={undoOrganize.isPending}
                isDisabled={isBusy}
                onPress={handleUndo}
              >
                <Icon icon={IconArrowBackUp} size="sm" />
                Undo last organize
              </Button>
            ) : null}
          </div>
        )}
        {last && !plan ? (
          <p className="text-muted-foreground mt-1.5 text-xs">
            Last organized {dateFormat.format(new Date(last.at))}, {last.files}{' '}
            {last.files === 1 ? 'file' : 'files'} moved.
          </p>
        ) : null}
      </>
    );
  };

  return (
    <section className="mt-10 max-w-3xl border-t pt-6">
      <h2 className="text-lg font-semibold">Organize library folder</h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Moves games into roms/&lt;system&gt;/, BIOS files into bios/ and saves next to a game into
        saves/. Nothing moves until you confirm, files are never deleted, and you can undo it.
      </p>
      {renderFolder()}
      {plan ? (
        <OrganizePreview
          plan={plan}
          isApplying={applyOrganize.isPending}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />
      ) : null}
      <OrganizeFileList title="Not moved" items={failed} />
    </section>
  );
}
