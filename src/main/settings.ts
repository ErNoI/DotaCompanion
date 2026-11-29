import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Preferences } from '../shared/preferences';

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Settings {
  gsiToken: string;
  /** The gamestate_integration folder the cfg was last installed to. */
  gsiDir?: string;
  windowBounds?: WindowBounds;
  preferences?: Partial<Preferences>;
}

/** App settings stored as JSON in the userData folder. */
export class SettingsStore {
  private readonly file: string;
  private data: Settings;

  constructor(userDataDir: string) {
    this.file = path.join(userDataDir, 'settings.json');
    this.data = this.load();
  }

  get(): Readonly<Settings> {
    return this.data;
  }

  update(patch: Partial<Settings>): void {
    this.data = { ...this.data, ...patch };
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2), 'utf8');
    } catch (err) {
      console.error('[settings] could not save', err);
    }
  }

  private load(): Settings {
    let parsed: Partial<Settings> = {};
    try {
      parsed = JSON.parse(
        fs.readFileSync(this.file, 'utf8'),
      ) as Partial<Settings>;
    } catch {
      // First run, or the file is corrupt. Start with defaults.
    }
    const settings: Settings = {
      ...parsed,
      gsiToken: parsed.gsiToken || randomUUID(),
    };
    if (!parsed.gsiToken) {
      this.data = settings;
      this.update({});
    }
    return settings;
  }
}
