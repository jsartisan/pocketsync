import { execFileSync } from 'child_process';
import { describe, expect, it } from 'vitest';

import { shellQuote } from './ssh';

describe('shellQuote', () => {
  it.each([
    'Crash Bandicoot (USA).chd',
    "Tony Hawk's Pro Skater",
    '$(rm -rf ~) `id` "quoted" ; && |',
    'ssh-ed25519 AAAA pocketsync',
  ])('passes %s to the shell unchanged', (value) => {
    const echoed = execFileSync('sh', ['-c', `printf %s ${shellQuote(value)}`]).toString();
    expect(echoed).toBe(value);
  });
});
