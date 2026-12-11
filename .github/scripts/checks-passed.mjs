// Waits until test:monorepo has finished on COMMIT, and fails unless it
// succeeded. A deploy or a release runs after it. With PULL_REQUEST, fails too
// once that pull request is closed: its preview would outlive the cleanup.
import { setTimeout as sleep } from 'node:timers/promises';

const WORKFLOW = 'test-monorepo.yml';
const EVERY = 15_000;
const TO_START = 5 * 60_000;
const TO_FINISH = 50 * 60_000;

/** What the newest run says: `passed`, `failed`, `running` or `missing`. */
export const stateOf = (run) => {
  if (run === undefined) return 'missing';
  if (run.status !== 'completed') return 'running';
  return run.conclusion === 'success' ? 'passed' : 'failed';
};

/**
 * Resolves once the checks passed, else throws why they did not. `get` reads a
 * path of this repository's API, `pause` waits, and `now` tells the time.
 */
export const waitForChecks = async ({
  commit,
  pullRequest,
  get,
  pause = sleep,
  now = Date.now,
}) => {
  const started = now();
  for (;;) {
    let run;
    let reached = true;
    try {
      const { workflow_runs: runs } = await get(
        `actions/workflows/${WORKFLOW}/runs?head_sha=${commit}&per_page=1`,
      );
      run = runs[0];
    } catch (error) {
      reached = false;
      console.log(`GitHub did not answer: ${error.message}`);
    }
    const state = reached ? stateOf(run) : 'running';
    if (state === 'passed') break;
    if (state === 'failed')
      throw new Error(`the checks ended as ${run.conclusion}: ${run.html_url}`);
    const waited = now() - started;
    if (state === 'missing' && waited >= TO_START)
      throw new Error(
        `test:monorepo has no run for ${commit}. Run it on this branch, then run this again.`,
      );
    if (waited >= TO_FINISH)
      throw new Error(
        `the checks did not finish in ${TO_FINISH / 60_000} minutes.`,
      );
    console.log(run ? `${run.status}: ${run.html_url}` : 'Not started yet.');
    await pause(EVERY);
  }
  if (!pullRequest) return;
  const { state } = await get(`pulls/${pullRequest}`);
  if (state !== 'open')
    throw new Error(`pull request #${pullRequest} is ${state}.`);
};

if (import.meta.main) {
  const { COMMIT, PULL_REQUEST, GH_TOKEN, GITHUB_API_URL, GITHUB_REPOSITORY } =
    process.env;
  const get = async (path) => {
    const response = await fetch(
      `${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/${path}`,
      {
        headers: {
          accept: 'application/vnd.github+json',
          authorization: `Bearer ${GH_TOKEN}`,
        },
        signal: AbortSignal.timeout(30_000),
      },
    );
    if (!response.ok) throw new Error(`${response.status} for ${path}`);
    return response.json();
  };
  try {
    await waitForChecks({ commit: COMMIT, pullRequest: PULL_REQUEST, get });
    console.log(`The checks passed for ${COMMIT}.`);
  } catch (error) {
    console.error(`::error::Not going out: ${error.message}`);
    process.exit(1);
  }
}
