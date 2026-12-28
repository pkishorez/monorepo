import { Effect, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import type { SelfOf } from '@kestack/kabuki/types';
import { AccountGroup } from '../replica/index.ts';
import type { WebsiteShape } from './shape.ts';

type Self = SelfOf<typeof WebsiteShape>;

export const watchAccounts = (self: Self) =>
  Effect.flatMap(Accounts, ({ state }) =>
    Stream.runForEach(state, (now) =>
      now._tag === 'Checking'
        ? Effect.void
        : self.send({
            _tag: 'AccountsSeen',
            active: now._tag === 'SignedIn' ? now.active.id : null,
            signedIn: now.accounts.map(({ id }) => id),
          }),
    ),
  );

export const forgetTheRest = (self: Self) =>
  Effect.flatMap(self.get, ({ model: { signedIn } }) =>
    signedIn === null ? Effect.void : AccountGroup.effect.keep(signedIn),
  ).pipe(
    Effect.catch(({ message }) =>
      Effect.logWarning(
        `Todos of an account that left are still in this browser: ${message}`,
      ),
    ),
  );
