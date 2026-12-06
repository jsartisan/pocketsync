import { describe, it, expect } from 'vitest';
import { classifyRomFile, getSystemForFolder } from './index';

describe('getSystemForFolder', () => {
  it('matches system aliases case insensitively', () => {
    expect(getSystemForFolder('PSP')).toBe('psp');
    expect(getSystemForFolder('PlayStation Portable')).toBe('psp');
    expect(getSystemForFolder('Game Boy')).toBe('gb');
  });

  it('matches the folder names ES-DE and EmuDeck use', () => {
    expect(getSystemForFolder('switch')).toBe('switch');
    expect(getSystemForFolder('ps2')).toBe('ps2');
    expect(getSystemForFolder('wii')).toBe('wii');
    expect(getSystemForFolder('n3ds')).toBe('n3ds');
    expect(getSystemForFolder('3ds')).toBe('n3ds');
    expect(getSystemForFolder('wiiu')).toBe('wiiu');
    expect(getSystemForFolder('psx')).toBe('psx');
    expect(getSystemForFolder('gamecube')).toBe('gc');
    expect(getSystemForFolder('fbneo')).toBe('arcade');
  });

  it('returns null for folders that name no system', () => {
    expect(getSystemForFolder('downloads')).toBeNull();
    expect(getSystemForFolder('ps3')).toBeNull();
  });
});

describe('classifyRomFile', () => {
  it('uses the extension when only one system has it', () => {
    expect(classifyRomFile('game.nes', null)).toBe('nes');
    expect(classifyRomFile('game.nsp', null)).toBe('switch');
    expect(classifyRomFile('game.xci', null)).toBe('switch');
    expect(classifyRomFile('game.3ds', null)).toBe('n3ds');
    expect(classifyRomFile('game.wbfs', null)).toBe('wii');
    expect(classifyRomFile('game.wux', null)).toBe('wiiu');
  });

  it('lets the system folder decide extensions several systems share', () => {
    expect(classifyRomFile('game.iso', 'ps2')).toBe('ps2');
    expect(classifyRomFile('game.iso', 'gc')).toBe('gc');
    expect(classifyRomFile('game.rvz', 'wii')).toBe('wii');
    expect(classifyRomFile('game.rvz', 'gc')).toBe('gc');
    expect(classifyRomFile('game.nds', 'ndsi')).toBe('ndsi');
    expect(classifyRomFile('game.chd', 'psx')).toBe('psx');
    expect(classifyRomFile('game.chd', 'ps2')).toBe('ps2');
  });

  it('refuses a shared extension with no system folder to settle it', () => {
    expect(classifyRomFile('game.iso', null)).toBeNull();
    expect(classifyRomFile('game.rvz', null)).toBeNull();
  });

  it('ignores files the folder system does not use', () => {
    expect(classifyRomFile('data.bin', 'switch')).toBeNull();
    expect(classifyRomFile('readme.txt', 'ps2')).toBeNull();
    expect(classifyRomFile('track 1.bin', 'psx')).toBeNull();
  });

  it('keeps a uniquely identified ROM that sits in another system folder', () => {
    expect(classifyRomFile('game.gba', 'nes')).toBe('gba');
  });
});
