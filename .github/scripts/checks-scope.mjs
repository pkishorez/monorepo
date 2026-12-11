// Says whether a pull request changes anything the checks read, as `needed`
// in $GITHUB_OUTPUT. Any other event checks everything.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const UNCHECKED = [/^\.changeset\//, /(^|\/)CHANGELOG\.md$/];

/** Whether any of these changed files can change a check's result. */
export const needsChecks = (files) =>
  files.some((file) => !UNCHECKED.some((pattern) => pattern.test(file)));

if (import.meta.main) {
  const files =
    process.env.GITHUB_EVENT_NAME === 'pull_request'
      ? execFileSync(
          'git',
          ['diff', '--name-only', '--no-renames', '-z', 'HEAD^1', 'HEAD'],
          { encoding: 'utf8' },
        )
          .split('\0')
          .filter(Boolean)
      : undefined;
  const needed = files === undefined || needsChecks(files);
  console.log(needed ? 'Checking.' : 'Only changesets and changelogs changed.');
  appendFileSync(
    process.env.GITHUB_OUTPUT ?? '/dev/null',
    `needed=${needed}\n`,
  );
}
