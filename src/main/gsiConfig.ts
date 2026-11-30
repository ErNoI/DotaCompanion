import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

export const GSI_CONFIG_FILENAME = 'gamestate_integration_dotacompanion.cfg';

const DOTA_FOLDER = 'dota 2 beta';

export interface GsiConfigOptions {
  port: number;
  token: string;
}

export function buildGsiConfig({ port, token }: GsiConfigOptions): string {
  return `"DotaCompanion"
{
  "uri"           "http://127.0.0.1:${port}/"
  "timeout"       "5.0"
  "buffer"        "0.1"
  "throttle"      "0.1"
  "heartbeat"     "30.0"
  "auth"
  {
    "token"       "${token}"
  }
  "data"
  {
    "provider"      "1"
    "map"           "1"
    "player"        "1"
    "hero"          "1"
    "abilities"     "1"
    "items"         "1"
    "events"        "1"
    "roshan"        "1"
    "neutralitems"  "1"
  }
}
`;
}

/** Library paths from Steam's libraryfolders.vdf. */
export function parseLibraryFolders(vdf: string): string[] {
  const paths: string[] = [];
  for (const match of vdf.matchAll(/"path"\s+"((?:[^"\\]|\\.)*)"/g)) {
    paths.push(match[1].replace(/\\\\/g, '\\'));
  }
  return paths;
}

/** Steam's install folder, read from the registry, with the default path as fallback. */
export async function findSteamPath(): Promise<string | null> {
  const run = promisify(execFile);
  const keys: Array<[string, string]> = [
    ['HKCU\\Software\\Valve\\Steam', 'SteamPath'],
    ['HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam', 'InstallPath'],
  ];
  for (const [key, value] of keys) {
    try {
      const { stdout } = await run('reg', ['query', key, '/v', value], {
        windowsHide: true,
      });
      const match = stdout.match(/REG_SZ\s+(.+)\r?\n?/);
      const found = match?.[1].trim();
      if (found && fs.existsSync(found)) return path.normalize(found);
    } catch {
      // The key isn't there; try the next one.
    }
  }
  const fallback = 'C:\\Program Files (x86)\\Steam';
  return fs.existsSync(fallback) ? fallback : null;
}

/** The `game/dota` folder of the Dota 2 install, searched across all Steam libraries. */
export async function findDotaGameDir(): Promise<string | null> {
  const steam = await findSteamPath();
  if (!steam) return null;

  const libraries = new Set<string>([steam]);
  const vdfPath = path.join(steam, 'steamapps', 'libraryfolders.vdf');
  try {
    for (const lib of parseLibraryFolders(fs.readFileSync(vdfPath, 'utf8'))) {
      libraries.add(path.normalize(lib));
    }
  } catch {
    // No libraryfolders.vdf, so only the main library is searched.
  }

  for (const lib of libraries) {
    const gameDir = path.join(
      lib,
      'steamapps',
      'common',
      DOTA_FOLDER,
      'game',
      'dota',
    );
    if (fs.existsSync(gameDir)) return gameDir;
  }
  return null;
}

export function gsiDirFor(dotaGameDir: string): string {
  return path.join(dotaGameDir, 'cfg', 'gamestate_integration');
}

/** The "dota 2 beta" folder a gamestate_integration folder belongs to. Easier to recognise than the full path. */
export function installDirFor(gsiDir: string): string {
  return path.resolve(gsiDir, '..', '..', '..', '..');
}

/**
 * Whether a saved gamestate_integration folder still belongs to a Dota install.
 * False after Dota is moved or uninstalled, so the app searches again
 * instead of writing the cfg into a folder Dota no longer reads.
 */
export function isDotaGsiDir(
  gsiDir: string,
  exists: (p: string) => boolean = fs.existsSync,
): boolean {
  const gameDir = path.dirname(path.dirname(gsiDir));
  return (
    exists(path.join(gameDir, 'cfg')) &&
    exists(path.join(gameDir, 'gameinfo.gi'))
  );
}

/**
 * Works out the gamestate_integration folder from a folder the user picked.
 * Accepts the Dota install folder or any folder inside it on the way down,
 * and a Steam library folder. Returns null if it isn't a Dota folder.
 */
export function resolvePickedFolder(
  picked: string,
  exists: (p: string) => boolean = fs.existsSync,
): string | null {
  const dir = path.normalize(picked);
  const base = path.basename(dir).toLowerCase();

  if (base === 'gamestate_integration') return dir;

  const candidates = [
    dir, // game/dota
    path.join(dir, 'dota'), // game
    path.join(dir, 'game', 'dota'), // dota 2 beta
    path.join(dir, DOTA_FOLDER, 'game', 'dota'), // steamapps/common
    path.join(dir, 'steamapps', 'common', DOTA_FOLDER, 'game', 'dota'), // library root
  ];
  if (base === 'cfg') candidates.unshift(path.dirname(dir));

  for (const gameDir of candidates) {
    if (
      exists(path.join(gameDir, 'cfg')) &&
      exists(path.join(gameDir, 'gameinfo.gi'))
    ) {
      return gsiDirFor(gameDir);
    }
  }
  return null;
}

export function writeGsiConfig(
  gsiDir: string,
  options: GsiConfigOptions,
): string {
  fs.mkdirSync(gsiDir, { recursive: true });
  const file = path.join(gsiDir, GSI_CONFIG_FILENAME);
  fs.writeFileSync(file, buildGsiConfig(options), 'utf8');
  return file;
}

export type ConfigCheck =
  | { status: 'missing'; installDir: string | null }
  | { status: 'outdated'; path: string; installDir: string }
  | { status: 'installed'; path: string };

export function checkGsiConfig(
  gsiDir: string,
  options: GsiConfigOptions,
): ConfigCheck {
  const file = path.join(gsiDir, GSI_CONFIG_FILENAME);
  try {
    const contents = fs.readFileSync(file, 'utf8');
    return contents === buildGsiConfig(options)
      ? { status: 'installed', path: file }
      : { status: 'outdated', path: file, installDir: installDirFor(gsiDir) };
  } catch {
    return { status: 'missing', installDir: installDirFor(gsiDir) };
  }
}
