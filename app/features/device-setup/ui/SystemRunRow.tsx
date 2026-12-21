import { Icon } from 'ui/components/Icon';
import { ProgressBar } from 'ui/components/ProgressBar';
import { IconAlertTriangle, IconCircleCheck } from '@tabler/icons-react';

import { getSystemDisplayName } from '@/utils/systems';

import { SystemArt } from './SystemArt';
import type { SystemRun, SystemRunPhase } from '../model/setup-store';

function describe(phase: SystemRunPhase) {
  switch (phase.kind) {
    case 'waiting':
      return 'Waiting';
    case 'app':
      return `Installing ${phase.emulator}. Tap Install if your device asks.`;
    case 'core':
      return 'Downloading the RetroArch core';
    case 'games':
      return `Copying games ${phase.done + 1} of ${phase.total}`;
    case 'files':
      return `Copying keys and BIOS files into ${phase.emulator}`;
    case 'ready':
      return phase.games === 0 ? 'Ready' : `Ready · ${phase.games} games copied`;
    case 'failed':
      return phase.message;
  }
}

/** How far along the phase is, from 0 to 100, or `null` for a step with no measure. */
function percent(phase: SystemRunPhase) {
  switch (phase.kind) {
    case 'waiting':
      return 0;
    case 'games':
      return Math.round((phase.done / Math.max(phase.total, 1)) * 100);
    case 'ready':
    case 'failed':
      return 100;
    default:
      return null;
  }
}

export type SystemRunRowProps = {
  run: SystemRun;
};

export function SystemRunRow({ run }: SystemRunRowProps) {
  const { phase } = run;
  const value = percent(phase);
  return (
    <div className="bg-card flex items-center gap-4 rounded-xl border px-3 py-2.5">
      <SystemArt system={run.system} className="h-10 w-14 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <span className="shrink-0 font-semibold">{getSystemDisplayName(run.system)}</span>
          {phase.kind === 'ready' ? (
            <Icon icon={IconCircleCheck} size="sm" className="text-success shrink-0" />
          ) : null}
          {phase.kind === 'failed' ? (
            <Icon icon={IconAlertTriangle} size="sm" className="text-destructive shrink-0" />
          ) : null}
          {phase.kind === 'failed' ? null : (
            <span className="text-muted-foreground ml-auto min-w-0 truncate text-right text-sm">
              {describe(phase)}
            </span>
          )}
        </div>
        {phase.kind === 'failed' ? (
          <span className="text-destructive text-sm">{phase.message}</span>
        ) : (
          <ProgressBar
            layout="inline"
            aria-label={getSystemDisplayName(run.system)}
            value={value ?? undefined}
            isIndeterminate={value === null}
          />
        )}
      </div>
    </div>
  );
}
