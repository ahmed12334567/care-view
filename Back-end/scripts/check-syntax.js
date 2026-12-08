import { readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';

async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) results.push(...await filesIn(path));
    else if (entry.name.endsWith('.js')) results.push(path);
  }
  return results;
}
let checked = 0;
for (const directory of ['src', 'scripts', 'test']) {
  for (const file of await filesIn(resolve(directory))) {
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (result.status !== 0) { console.error(result.stderr); process.exitCode = 1; }
    checked++;
  }
}
console.log(`Checked ${checked} JavaScript files`);
