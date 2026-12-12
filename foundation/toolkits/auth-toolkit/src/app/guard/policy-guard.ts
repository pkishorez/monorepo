import { Effect, Effectable } from 'effect';

import type { Forbidden } from './errors.js';
import { User, type Policy } from './guard.js';

export const withEffect = <G extends object>(
  guard: G,
  policy: Policy,
): G & Effect.Effect<void, Forbidden, User> =>
  Object.setPrototypeOf(
    guard,
    Effectable.Prototype<Effect.Effect<void, Forbidden, User>>({
      label: 'auth-toolkit/policy',
      evaluate: () => Effect.flatMap(User, policy),
    }),
  );
