import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { test } from 'node:test';

/** Every command a script runs, through the `pnpm <script>` steps in it. */
const commands = (scripts, name) =>
  (scripts[name] ?? '').split('&&').flatMap((step) => {
    const [, inner] = /^pnpm ([\w:]+)$/.exec(step.trim()) ?? [];
    return inner && scripts[inner] ? commands(scripts, inner) : [step.trim()];
  });

test("every Laymos Project is linted by its package's lint script, which `pnpm lint` runs", () => {
  const projects = execFileSync('git', ['ls-files', '*laymos.config.json'], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter((path) => path && !path.includes('/tests/fixtures/'))
    .map(dirname);
  assert.ok(projects.length > 0);
  const missed = projects.filter((project) => {
    const { scripts } = JSON.parse(
      readFileSync(`${project}/package.json`, 'utf8'),
    );
    return !commands(scripts, 'lint').some((command) =>
      /^(node bin\/)?laymos(\.mjs)? lint$/.test(command),
    );
  });
  assert.deepEqual(missed, []);
});
