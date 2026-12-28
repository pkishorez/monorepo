import { Effect, Schedule, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { DeviceSignIn } from '@kestack/auth-toolkit/client/device';
import type { SelfOf } from '@kestack/kabuki/types';
import { TodosClient } from '../../todos/client/index.ts';
import type { CliShape } from './shape.ts';

export const signIn = (self: SelfOf<typeof CliShape, 'SigningIn'>) =>
  Effect.gen(function* () {
    const accounts = yield* Accounts;
    if ((yield* accounts.check)._tag !== 'SignedIn') yield* accounts.signIn();
    const now = yield* accounts.current;
    if (now._tag === 'SignedIn')
      yield* self.send({ _tag: 'SignedInAs', email: now.active.email });
  }).pipe(
    Effect.catch(({ message }) =>
      self.send({ _tag: 'SignInFailed', why: message }),
    ),
  );

export const watchSignIn = (self: SelfOf<typeof CliShape, 'Live'>) =>
  Effect.flatMap(DeviceSignIn, ({ changes }) =>
    Stream.runForEach(changes, (now) =>
      now === null ? self.send({ _tag: 'SignInEnded' }) : Effect.void,
    ),
  ).pipe(Effect.orDie);

export const watchTodos = (self: SelfOf<typeof CliShape, 'Live'>) =>
  Effect.flatMap(TodosClient, ({ watch }) =>
    Stream.runForEach(watch, (todos) =>
      self.send({ _tag: 'TodosSeen', todos }),
    ),
  ).pipe(Effect.retry(Schedule.spaced('2 seconds')), Effect.ignore);
