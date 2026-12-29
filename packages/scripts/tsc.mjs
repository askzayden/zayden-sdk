// Runs the workspace's TypeScript compiler on one project file.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
const TSC = join(dirname(createRequire(import.meta.url).resolve('typescript/package.json')), 'bin', 'tsc');
export function tsc(cwd, ...args) { execFileSync(process.execPath, [TSC, ...args], { cwd, stdio: 'inherit' }); }
