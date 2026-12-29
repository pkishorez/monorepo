import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const alchemy = (args, options) =>
  execFileSync('pnpm', ['exec', 'alchemy', ...args], options);

const listPreviews = () =>
  alchemy(['state', 'list', '--recursive', '--backend', 'cloudflare'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });

const pullRequestState = (pr) =>
  execFileSync(
    'gh',
    [
      'api',
      `repos/${process.env.GITHUB_REPOSITORY}/pulls/${pr}`,
      '-q',
      '.state',
    ],
    { encoding: 'utf8' },
  ).trim();

const destroyPreview = ({ stack, stage }) =>
  alchemy(
    [
      'destroy',
      '--config',
      '.github/scripts/clean-previews.run.ts',
      '--stage',
      stage,
      '--yes',
    ],
    { env: { ...process.env, STACK: stack }, stdio: 'inherit' },
  );

export const previewsIn = (listing) => {
  const found = new Map();
  for (const line of listing.split('\n')) {
    const [, stack, stage] =
      /^([^/\s]+)\/(pr[1-9]\d*)(?:\/|$)/.exec(line) ?? [];
    if (stack) found.set(`${stack}/${stage}`, { stack, stage });
  }
  return [...found.values()];
};

export const cleanPreviews = ({ listing, stateOf, destroy }) => {
  const results = [];
  for (const preview of previewsIn(listing)) {
    const name = `${preview.stack}/${preview.stage}`;
    try {
      const state = stateOf(preview.stage.slice(2));
      if (state === 'closed') destroy(preview);
      else if (state !== 'open') throw new Error(`Unknown state "${state}"`);
      results.push({ name, result: state === 'closed' ? 'destroyed' : 'kept' });
    } catch (error) {
      console.error(`::error::${name}: ${error.message.split('\n')[0]}`);
      results.push({ name, result: 'failed' });
    }
  }
  return results;
};

if (import.meta.main) {
  const results = cleanPreviews({
    listing: listPreviews(),
    stateOf: pullRequestState,
    destroy: destroyPreview,
  });
  console.table(results);
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    ['| Preview | Result |', '| --- | --- |']
      .concat(results.map(({ name, result }) => `| ${name} | ${result} |`))
      .join('\n') + '\n',
  );
  if (results.some(({ result }) => result === 'failed')) process.exit(1);
}
