import { proxy } from 'valtio';

import type { SystemCode } from '@/types/system';
import type { AcceptButton } from '@/types/emulator';

import type { GamesChoice } from './setup-plan';

/** The wizard's screens, in order. */
export type SetupStep = 'systems' | 'buttons' | 'games' | 'install';

/** Where one system's setup is: its emulator, its RetroArch core, its games, then its keys and BIOS. */
export type SystemRunPhase =
  | { kind: 'waiting' }
  | { kind: 'app'; emulator: string }
  | { kind: 'core' }
  | { kind: 'games'; done: number; total: number }
  | { kind: 'files'; emulator: string }
  | { kind: 'ready'; games: number }
  | { kind: 'failed'; message: string };

export type SystemRun = {
  system: SystemCode;
  phase: SystemRunPhase;
};

type SetupState = {
  step: SetupStep;
  /** `null` until the user changes the picks, so the defaults follow the library as it loads. */
  picked: SystemCode[] | null;
  /** `null` until the user picks, so the screen shows what ES-DE uses now. */
  acceptButton: AcceptButton | null;
  games: GamesChoice;
  runs: SystemRun[];
  running: boolean;
};

// Kept outside the page, so setup keeps going and shows its progress after the user leaves it.
export const setupStore = proxy<SetupState>({
  step: 'systems',
  picked: null,
  acceptButton: null,
  games: 'all',
  runs: [],
  running: false,
});

export const isFinished = (phase: SystemRunPhase) =>
  phase.kind === 'ready' || phase.kind === 'failed';
