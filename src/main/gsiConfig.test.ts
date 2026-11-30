import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildGsiConfig,
  installDirFor,
  isDotaGsiDir,
  parseLibraryFolders,
  resolvePickedFolder,
} from './gsiConfig';

describe('parseLibraryFolders', () => {
  it('reads library paths and unescapes backslashes', () => {
    const vdf = [
      '"libraryfolders"',
      '{',
      '  "0"',
      '  {',
      '    "path"    "C:\\\\Program Files (x86)\\\\Steam"',
      '    "label"   ""',
      '  }',
      '  "1"',
      '  {',
      '    "path"    "D:\\\\SteamLibrary"',
      '  }',
      '}',
    ].join('\n');
    expect(parseLibraryFolders(vdf)).toEqual([
      'C:\\Program Files (x86)\\Steam',
      'D:\\SteamLibrary',
    ]);
  });
});

describe('buildGsiConfig', () => {
  it('includes the port and token', () => {
    const cfg = buildGsiConfig({ port: 53000, token: 'abc' });
    expect(cfg).toContain('"uri"           "http://127.0.0.1:53000/"');
    expect(cfg).toContain('"token"       "abc"');
  });
});

describe('resolvePickedFolder', () => {
  const lib = path.normalize('D:/SteamLibrary');
  const gameDir = path.join(
    lib,
    'steamapps',
    'common',
    'dota 2 beta',
    'game',
    'dota',
  );
  const existing = new Set([
    path.join(gameDir, 'cfg'),
    path.join(gameDir, 'gameinfo.gi'),
  ]);
  const exists = (p: string) => existing.has(path.normalize(p));
  const expected = path.join(gameDir, 'cfg', 'gamestate_integration');

  it.each([
    ['library root', lib],
    ['steamapps/common', path.join(lib, 'steamapps', 'common')],
    ['dota 2 beta', path.join(lib, 'steamapps', 'common', 'dota 2 beta')],
    ['game', path.dirname(gameDir)],
    ['game/dota', gameDir],
    ['cfg', path.join(gameDir, 'cfg')],
    ['gamestate_integration', expected],
  ])('accepts the %s folder', (_name, picked) => {
    expect(resolvePickedFolder(picked, exists)).toBe(expected);
  });

  it('rejects unrelated folders', () => {
    expect(resolvePickedFolder(path.normalize('C:/Users'), exists)).toBeNull();
  });
});

describe('installDirFor / isDotaGsiDir', () => {
  const installDir = path.normalize(
    'D:/SteamLibrary/steamapps/common/dota 2 beta',
  );
  const gameDir = path.join(installDir, 'game', 'dota');
  const gsiDir = path.join(gameDir, 'cfg', 'gamestate_integration');
  const existing = new Set([
    path.join(gameDir, 'cfg'),
    path.join(gameDir, 'gameinfo.gi'),
  ]);
  const exists = (p: string) => existing.has(path.normalize(p));

  it('gives the "dota 2 beta" folder for a gamestate_integration folder', () => {
    expect(installDirFor(gsiDir)).toBe(path.resolve(installDir));
  });

  it('accepts a folder inside a Dota install', () => {
    expect(isDotaGsiDir(gsiDir, exists)).toBe(true);
  });

  it('rejects a saved folder whose Dota install is gone', () => {
    expect(isDotaGsiDir(gsiDir, () => false)).toBe(false);
  });
});
