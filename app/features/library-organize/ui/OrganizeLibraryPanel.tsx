import { useState } from 'react';
import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';
import { Button } from 'ui/components/Button';
import { Checkbox } from 'ui/components/Checkbox';
import { Alert, AlertDescription, AlertIcon } from 'ui/components/Alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'ui/components/Card';
import {
  IconArrowBackUp,
  IconDeviceMobileOff,
  IconFolderOpen,
  IconListSearch,
} from '@tabler/icons-react';

import type { OrganizePlan } from '@/types/organize';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';
import { useChooseLibraryPathMutation } from '@/entities/rom/hooks/useMediaMutations';
import {
  useApplyOrganizeMutation,
  useLastOrganizeQuery,
  useOrganizeUnavailableQuery,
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
  const libraryPath = settings?.libraryPath ?? '';
  const { data: unavailableReason } = useOrganizeUnavailableQuery(libraryPath);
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
    if (!libraryPath) {
      return (
        <div>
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
    if (unavailableReason) {
      return (
        <>
          <p className="font-mono text-xs break-all">{libraryPath}</p>
          <Alert variant="neutral" appearance="tinted" className="mt-3">
            <AlertIcon icon={IconDeviceMobileOff} />
            <AlertDescription>{unavailableReason}</AlertDescription>
          </Alert>
        </>
      );
    }
    return (
      <>
        <p className="font-mono text-xs break-all">{libraryPath}</p>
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
          <div className="mt-4 flex flex-wrap gap-3">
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
    <Card>
      <CardHeader>
        <CardTitle>Organize library folder</CardTitle>
        <CardDescription>
          Moves games into roms/&lt;system&gt;/, BIOS files into bios/ and saves next to a game into
          saves/. Nothing moves until you confirm, files are never deleted, and you can undo it.
        </CardDescription>
      </CardHeader>
      <CardContent>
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
      </CardContent>
    </Card>
  );
}
