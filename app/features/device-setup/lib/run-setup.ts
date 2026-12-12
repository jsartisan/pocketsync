import type { AcceptButton } from '@/types/emulator';
import type { EmulatorId } from '@/types/emulator';
import type { ApiResult } from '@/types/electron-api';
import { queryClient } from '@/shared/lib/query-client';
import { queryKeys } from '@/shared/model/query-keys';

import { setupStore, type SystemRun, type SystemRunPhase } from '../model/setup-store';
import { gamesToInstall, type GamesChoice, type SetupSystem } from '../model/setup-plan';

export type SetupInput = {
  systems: SetupSystem[];
  games: GamesChoice;
  acceptButton: AcceptButton;
  installedIds: ReadonlySet<string>;
};

class StepFailed extends Error {}

function check(result: ApiResult<void>) {
  if (!result.success) throw new StepFailed(result.userMessage ?? result.error);
}

function setPhase(run: SystemRun, phase: SystemRunPhase) {
  run.phase = phase;
}

/**
 * Installs each picked system's emulator, RetroArch core and games, then gives the emulator its
 * keys and BIOS files, one system at a time. A system
 * that fails keeps its message and the rest carry on, so one missing download doesn't stop setup.
 */
export async function runSetup({ systems, games, acceptButton, installedIds }: SetupInput) {
  if (setupStore.running) return;
  setupStore.runs = systems.map((system) => ({
    system: system.system,
    phase: { kind: 'waiting' },
  }));
  setupStore.running = true;
  const installedEmulators = new Set<EmulatorId>();
  try {
    await window.emulator.setAcceptButton(acceptButton).catch(() => undefined);
    for (const [index, system] of systems.entries()) {
      const run = setupStore.runs[index];
      try {
        await setUpSystem(run, system, games, installedIds, installedEmulators);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setPhase(run, { kind: 'failed', message });
      }
    }
  } finally {
    setupStore.running = false;
    await queryClient.invalidateQueries({ queryKey: queryKeys.roms.all });
  }
}

async function setUpSystem(
  run: SystemRun,
  system: SetupSystem,
  games: GamesChoice,
  installedIds: ReadonlySet<string>,
  installedEmulators: Set<EmulatorId>
) {
  const emulator = system.emulator;
  if (!emulator) throw new StepFailed('Pocketsync has no emulator for this system here yet.');
  if (emulator.state === 'missing' && !installedEmulators.has(emulator.id)) {
    setPhase(run, { kind: 'app', emulator: emulator.name });
    check(await window.emulator.install(emulator.id));
  }
  installedEmulators.add(emulator.id);
  if (emulator.id === 'retroarch') {
    setPhase(run, { kind: 'core' });
    check(await window.emulator.installCore(system.system));
  }
  const roms = gamesToInstall(system, games, installedIds);
  for (const [done, rom] of roms.entries()) {
    setPhase(run, { kind: 'games', done, total: roms.length });
    check(await window.emulator.installGame(rom.id));
  }
  setPhase(run, { kind: 'files', emulator: emulator.name });
  check(await window.emulator.giveSystemFiles(system.system));
  setPhase(run, { kind: 'ready', games: roms.length });
}
