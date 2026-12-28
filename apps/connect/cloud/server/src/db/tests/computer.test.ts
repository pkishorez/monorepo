import { Effect, Schema } from 'effect';
import { expect, it } from 'vitest';
import { ComputerRecord } from '../computer.ts';

it('a computer kept before Apps could be stopped still runs its Apps', async () => {
  const kept = {
    _v: 'v1',
    computerId: 'macbook',
    userId: 'ada',
    signInId: 'first-sign-in',
    name: 'MacBook',
    state: 'Running',
    lastHeardAt: '2026-12-01T00:00:00.000Z',
    launcher: { version: '1.0.0', problem: null },
    connect: {
      version: '1.0.0',
      status: { _tag: 'Offline', why: 'Asleep' },
    },
    apps: ['todos', 'notes'],
  };
  expect(
    await Effect.runPromise(
      Schema.decodeUnknownEffect(ComputerRecord.schema)(kept),
    ),
  ).toMatchObject({
    name: 'MacBook',
    connect: null,
    apps: [
      { id: 'todos', state: 'Running', local: null },
      { id: 'notes', state: 'Running', local: null },
    ],
  });
});
