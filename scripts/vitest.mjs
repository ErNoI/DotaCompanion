// Runs Vitest from the real path of the project folder.
// On Windows a lowercase drive letter in the cwd (VS Code opens "d:\...")
// makes Vitest load itself twice, and every suite fails with
// "Cannot read properties of undefined (reading 'config')".
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const cwd = fs.realpathSync.native(process.cwd());
const bin = path.join(cwd, 'node_modules', 'vitest', 'vitest.mjs');
const result = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
