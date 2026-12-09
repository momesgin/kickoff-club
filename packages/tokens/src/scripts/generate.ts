// Regenerates src/generated/ from tokens.json. With --check, fails instead of writing when the
// committed files are out of date (CI runs the same comparison as a unit test).
import { readFile, writeFile } from 'node:fs/promises';

import { format, resolveConfig } from 'prettier';

import { compileCss, compileTs } from '../compile.ts';

import type { TokenFile } from '../compile.ts';

const root = new URL('../../', import.meta.url);
const file = JSON.parse(await readFile(new URL('tokens.json', root), 'utf8')) as TokenFile;

const outputs = [
  { path: new URL('src/generated/tokens.css', root), source: compileCss(file) },
  { path: new URL('src/generated/tokens.ts', root), source: compileTs(file) },
];

const check = process.argv.includes('--check');
let stale = false;
for (const { path, source } of outputs) {
  const options = await resolveConfig(path);
  const formatted = await format(source, { ...options, filepath: path.pathname });
  const current = await readFile(path, 'utf8').catch(() => '');
  if (current === formatted) continue;
  if (check) {
    stale = true;
    process.stderr.write(
      `${path.pathname} is out of date. Run: pnpm --filter @kickoff/tokens generate\n`,
    );
  } else {
    await writeFile(path, formatted);
    process.stdout.write(`Wrote ${path.pathname}\n`);
  }
}
if (stale) process.exitCode = 1;
