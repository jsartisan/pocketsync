import { describe, expect, it } from 'vitest';

import { navigationKind } from './transitions';

const at = (pathname: string) => ({ pathname });

describe('navigationKind', () => {
  it('pushes into a child screen', () => {
    expect(navigationKind(at('/library'), at('/library/games/42'))).toBe('push');
    expect(navigationKind(at('/'), at('/devices'))).toBe('push');
  });

  it('pops back up to a parent screen, however it got there', () => {
    expect(navigationKind(at('/library/games/42'), at('/library'))).toBe('pop');
    expect(navigationKind(at('/devices/abc/'), at('/devices'))).toBe('pop');
  });

  it('fades between sibling screens such as tabs', () => {
    expect(navigationKind(at('/library'), at('/master'))).toBe('fade');
    expect(navigationKind(at('/library/games/1'), at('/library/games/2'))).toBe('fade');
    expect(navigationKind(at('/library'), at('/library-old'))).toBe('fade');
  });

  it('does not animate when the screen stays the same', () => {
    expect(navigationKind(at('/library'), at('/library/'))).toBeNull();
    expect(navigationKind(undefined, at('/library'))).toBeNull();
  });
});
