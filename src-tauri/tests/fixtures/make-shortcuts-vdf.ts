// Regenerates shortcuts.vdf with the Electron build's writer, so the Rust writer can be compared byte for byte:
// pnpm exec tsx src-tauri/tests/fixtures/make-shortcuts-vdf.ts
import { writeFileSync } from 'node:fs';
import path from 'node:path';

import { serializeBinaryVdf } from '../../../src/main/emulators/steamos/binaryVdf';
import { planSteamShortcuts } from '../../../src/main/emulators/steamos/steamPlan';

const existing = serializeBinaryVdf({
  shortcuts: {
    '0': {
      appid: -123456789,
      AppName: 'Firefox',
      Exe: '"/usr/bin/firefox"',
      tags: { '0': 'Browsers' },
    },
  },
});

const steps = planSteamShortcuts({
  homeDir: '/home/deck',
  steamConfigDirs: ['/home/deck/.local/share/Steam/userdata/42/config'],
  games: [
    {
      appName: 'Super Metroid',
      system: 'snes',
      romPath: '/run/media/deck/SD/Roms/SFC/Super Metroid.sfc',
      art: { grid: '/lib/media/snes/steam/grid/Super Metroid.jpg' },
    },
    {
      appName: 'Pokémon Émeraude',
      system: 'gba',
      romPath: '/run/media/deck/SD/Roms/GBA/Pokémon Émeraude.gba',
      art: { icon: '/lib/media/gba/steam/icon/Pokémon Émeraude.png' },
    },
  ],
});

const edit = steps.find((step) => step.kind === 'edit-bytes');
if (edit?.kind !== 'edit-bytes') throw new Error('expected a shortcuts.vdf edit');
writeFileSync(path.join(import.meta.dirname, 'shortcuts.vdf'), edit.apply(existing));
