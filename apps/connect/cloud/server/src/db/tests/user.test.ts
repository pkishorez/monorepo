import { Effect, Schema } from 'effect';
import { expect, it } from 'vitest';
import { UserRecord } from '../user.ts';

it('an account kept before releases had one hash joins a release again', async () => {
  const kept = {
    _v: 'v1',
    userId: 'ada',
    versions: { connect: '1.0.0', apps: { todos: '1.0.0' } },
  };
  expect(
    await Effect.runPromise(
      Schema.decodeUnknownEffect(UserRecord.schema)(kept),
    ),
  ).toMatchObject({ userId: 'ada', release: null });
});

it('an account kept before Apps were updated one by one stays on its release', async () => {
  const kept = { _v: 'v2', userId: 'ada', release: 'abc' };
  expect(
    await Effect.runPromise(
      Schema.decodeUnknownEffect(UserRecord.schema)(kept),
    ),
  ).toMatchObject({ userId: 'ada', release: 'abc', apps: {} });
});

it('an account kept before favourites has none', async () => {
  const kept = {
    _v: 'v3',
    userId: 'ada',
    release: 'abc',
    apps: { todos: 'a' },
  };
  expect(
    await Effect.runPromise(
      Schema.decodeUnknownEffect(UserRecord.schema)(kept),
    ),
  ).toMatchObject({ release: 'abc', apps: { todos: 'a' }, favourites: [] });
});

it('an account that kept setups keeps each Claude model of them once', async () => {
  const setup = {
    computerId: 'macbook',
    agentId: 'claude',
    kind: 'Claude',
    model: 'opus',
    effort: 'high',
    speed: null,
    webSearch: null,
    seenAs: { agent: 'Claude', model: 'Opus' },
  };
  const kept = {
    _v: 'v4',
    userId: 'ada',
    release: null,
    apps: {},
    favourites: [
      setup,
      { ...setup, effort: 'low' },
      { ...setup, model: null },
      { ...setup, agentId: 'codex', kind: 'Codex', model: 'gpt' },
    ],
  };
  const { favourites } = await Effect.runPromise(
    Schema.decodeUnknownEffect(UserRecord.schema)(kept),
  );
  const { kind: _kind, webSearch: _webSearch, ...first } = setup;
  expect(favourites).toEqual([first]);
});
