import { Effect, Schema } from 'effect';
import { expect, it } from 'vitest';
import { UserRecord } from '../user.ts';

it('reads a User saved before Apps, with no Apps chosen', async () => {
  const before = { _v: 'v1', userId: 'ada', chosenConnect: '1.0.0' };
  expect(
    await Effect.runPromise(
      Schema.decodeUnknownEffect(UserRecord.schema)(before),
    ),
  ).toEqual({
    userId: 'ada',
    chosen: { revision: 0, connect: '1.0.0', apps: [] },
  });
});

it('reads a choice saved before it had a revision, as revision 0', async () => {
  const before = {
    _v: 'v2',
    userId: 'ada',
    chosen: { connect: '1.0.0', apps: [] },
  };
  expect(
    await Effect.runPromise(
      Schema.decodeUnknownEffect(UserRecord.schema)(before),
    ),
  ).toEqual({
    userId: 'ada',
    chosen: { revision: 0, connect: '1.0.0', apps: [] },
  });
});
