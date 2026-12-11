import assert from 'node:assert/strict';
import { test } from 'node:test';
import { waitForChecks } from './checks-passed.mjs';

/** Answers each read of the runs with the next of `answers`, the last for good. */
const wait = (answers, { pullRequest, state = 'open' } = {}) => {
  let time = 0;
  let at = 0;
  const asked = [];
  return {
    asked,
    done: waitForChecks({
      commit: 'abc',
      pullRequest,
      now: () => time,
      pause: async (ms) => {
        time += ms;
      },
      get: async (path) => {
        asked.push(path);
        if (path.startsWith('pulls/')) return { state };
        const answer = answers[Math.min(at++, answers.length - 1)];
        if (answer instanceof Error) throw answer;
        return { workflow_runs: answer ? [answer] : [] };
      },
    }),
  };
};
const running = { status: 'in_progress', html_url: 'url' };
const ended = (conclusion) => ({
  status: 'completed',
  conclusion,
  html_url: 'url',
});

test('waits for a run to start and to succeed, on the same commit', async () => {
  const { asked, done } = wait([undefined, running, ended('success')]);
  await done;
  assert.equal(asked.length, 3);
  assert.match(asked[0], /head_sha=abc/);
});

test('refuses every other end', async () => {
  for (const conclusion of [
    'failure',
    'cancelled',
    'skipped',
    'timed_out',
    'action_required',
  ])
    await assert.rejects(wait([ended(conclusion)]).done, {
      message: `the checks ended as ${conclusion}: url`,
    });
});

test('gives up on a commit nothing checks, and on checks that never end', async () => {
  await assert.rejects(wait([undefined]).done, /has no run for abc/);
  await assert.rejects(wait([running]).done, /did not finish in 50 minutes/);
});

test('asks again when GitHub does not answer', async () => {
  await wait([new Error('502'), ended('success')]).done;
  await assert.rejects(wait([new Error('502')]).done, /did not finish/);
});

test('does not preview a pull request closed while it waited', async () => {
  await wait([ended('success')], { pullRequest: '7' }).done;
  await assert.rejects(
    wait([ended('success')], { pullRequest: '7', state: 'closed' }).done,
    /pull request #7 is closed/,
  );
});
