import path from 'node:path';

import { expandHome } from './launch';
import type { EmulatorDef, EmulatorId, HostId } from './types';

/** Copy the app bundle out of a disk image into the first install location that accepts it. */
export interface DmgInstall {
  kind: 'dmg';
  url: string;
  /** The bundle's name at the image's root, the same name it gets once installed. */
  bundleName: string;
  /** Install locations in order of preference. A present one means there is nothing to do. */
  destinations: string[];
}

export type InstallError =
  | { kind: 'unsupported-host'; host: HostId; emulator: EmulatorId }
  | { kind: 'no-install-source'; host: HostId; emulator: EmulatorId };

export type InstallPlan = { ok: true; install: DmgInstall } | { ok: false; error: InstallError };

export function planInstall(host: HostId, emulator: EmulatorDef, homeDir: string): InstallPlan {
  const spec = emulator.hosts[host];
  if (!spec) return { ok: false, error: { kind: 'unsupported-host', host, emulator: emulator.id } };
  if (spec.install?.kind !== 'dmg') {
    return { ok: false, error: { kind: 'no-install-source', host, emulator: emulator.id } };
  }

  const destinations = spec.appPaths.map((appPath) => expandHome(appPath, homeDir));
  return {
    ok: true,
    install: {
      kind: 'dmg',
      url: spec.install.url,
      bundleName: path.basename(destinations[0]),
      destinations,
    },
  };
}

export function installErrorMessage(error: InstallError, emulator: EmulatorDef): string {
  switch (error.kind) {
    case 'unsupported-host':
      return `${emulator.name} can't run on this computer yet.`;
    case 'no-install-source':
      return `Pocketsync can't install ${emulator.name} on this computer. Get it from its website.`;
  }
}
