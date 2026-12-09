// Prints a Markdown table of line, branch and function coverage for every
// workspace that produced a coverage report. CI appends it to the job summary.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

interface CoverageMetric {
  pct: number;
}

interface CoverageSummary {
  total: { lines: CoverageMetric; branches: CoverageMetric; functions: CoverageMetric };
}

const workspaceDirs = ['apps', 'packages'].flatMap((group) =>
  existsSync(group) ? readdirSync(group).map((name) => join(group, name)) : [],
);

const rows: string[] = [];
for (const dir of workspaceDirs) {
  const file = join(dir, 'coverage', 'coverage-summary.json');
  if (!existsSync(file)) continue;
  const { total } = JSON.parse(readFileSync(file, 'utf8')) as CoverageSummary;
  rows.push(
    `| \`${dir}\` | ${String(total.lines.pct)}% | ${String(total.branches.pct)}% | ${String(total.functions.pct)}% |`,
  );
}

const lines = ['## Unit test coverage', ''];
if (rows.length === 0) {
  lines.push('No workspace has tests yet.');
} else {
  lines.push('| Workspace | Lines | Branches | Functions |', '| --- | --- | --- | --- |', ...rows);
}
process.stdout.write(`${lines.join('\n')}\n`);
