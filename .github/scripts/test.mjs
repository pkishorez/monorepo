import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isOutdated, plan } from './test-plan.mjs';
import { renderSummary } from './test-summary.mjs';

const root = process.cwd();
const runs = plan(root);
const titleOf = ({ name, only }) => (only ? `${name} (${only})` : name);
console.log(`${runs.length} test runs:\n  ${runs.map(titleOf).join('\n  ')}`);
if (process.argv.includes('--plan')) {
  const filters = runs.map(({ name }) => `--filter {${name}}...`).join(' ');
  appendFileSync(
    process.env.GITHUB_OUTPUT ?? '/dev/null',
    `count=${runs.length}\nfilters=${filters}\n`,
  );
  process.exit(0);
}
const directory = mkdtempSync(join(tmpdir(), 'monorepo-test-reports-'));
const results = [];
try {
  for (const run of runs) {
    const title = titleOf(run);
    const summaryPath = join(directory, `${results.length}.md`);
    console.log(`::group::${title}`);
    const only = run.only ? ['-t', run.only] : [];
    const began = performance.now();
    const result = spawnSync('pnpm', ['run', 'test', ...only], {
      cwd: join(root, run.name),
      stdio: 'inherit',
      env: { ...process.env, CI: 'true', GITHUB_STEP_SUMMARY: summaryPath },
    });
    if (result.error) console.error(result.error);
    const took = Math.round((performance.now() - began) / 1000);
    console.log('::endgroup::');
    if (isOutdated(run, took))
      console.log(
        `::warning file=.github/scripts/test-plan.mjs::${title} took ${took} seconds, and the plan expects ${run.seconds}. Update it, so that no group waits for another.`,
      );
    let report = '';
    try {
      report = readFileSync(summaryPath, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    results.push({ name: title, passed: result.status === 0, report });
  }
} finally {
  const summary = renderSummary(results);
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  rmSync(directory, { recursive: true, force: true });
}
if (results.length === 0 || results.some((result) => !result.passed))
  process.exitCode = 1;
