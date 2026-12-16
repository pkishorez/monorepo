import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url);
const cli = new URL('apps/connect/cli/', root);

test('connect-release-ready.sh checks only files the ke-connect package ships', () => {
  const [packed] = JSON.parse(
    execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
      cwd: cli,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }),
  );
  const shipped = new Set(packed.files.map(({ path }) => path));
  const script = readFileSync(
    new URL('.github/scripts/connect-release-ready.sh', root),
    'utf8',
  );
  const checked = [...script.matchAll(/"\$installed\/([\w./-]+\.m?js)"/g)].map(
    ([, path]) => path,
  );
  const { bin } = JSON.parse(
    readFileSync(new URL('package.json', cli), 'utf8'),
  );
  assert.ok(checked.length > 0);
  for (const path of [...checked, bin['ke-connect']])
    assert.ok(shipped.has(path), `${path} is not in the package`);
});
