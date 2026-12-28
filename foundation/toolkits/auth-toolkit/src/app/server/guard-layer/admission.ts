import { Effect, Option } from 'effect';

import {
  AccountChanged,
  bearerToken,
  EXPECT_USER,
  Forbidden,
  Policies,
  Unauthenticated,
  Unavailable,
  type Label,
  type Principal,
} from '../../guard/index.js';
import { sharedNames } from '../callers/index.js';
import type { Guard, Resolution } from '../contract/index.js';
import { cookieChanges } from './refreshed-cookies.js';

type Attributes = Readonly<Record<string, unknown>>;

export const identify = (
  { resolve }: Pick<Guard, 'resolve'>,
  request: Request,
  attributes: Attributes,
): Effect.Effect<Resolution | null, Unavailable | Forbidden> =>
  Effect.gen(function* () {
    const resolved = yield* resolve(request);

    if (resolved === null) {
      yield* Effect.logDebug('No valid session');
      yield* Effect.annotateCurrentSpan('auth.verification.outcome', 'missing');
      return resolved;
    }

    yield* Effect.logDebug('Session verified');
    yield* Effect.annotateCurrentSpan('auth.verification.outcome', 'verified');
    yield* Effect.annotateCurrentSpan(
      'auth.refreshed_cookie.count',
      resolved.refreshedCookies.length,
    );
    if (resolved.refreshedCookies.length > 0) {
      const changes = cookieChanges(
        request.headers.get('cookie') ?? undefined,
        resolved.refreshedCookies,
      );
      yield* Effect.logInfo('Session cookies updated').pipe(
        Effect.annotateLogs(changes),
      );
      yield* Effect.annotateCurrentSpan({
        'auth.cookie.added': changes.added,
        'auth.cookie.refreshed': changes.refreshed,
        'auth.cookie.reissued': changes.reissued,
        'auth.cookie.removed': changes.removed,
      });
    }
    return resolved;
  }).pipe(
    Effect.catch((error): Effect.Effect<never, Unavailable | Forbidden> =>
      error instanceof Forbidden
        ? Effect.fail(error)
        : Effect.andThen(
            Effect.logWarning('Session verification unavailable'),
            Effect.fail(
              new Unavailable({ reason: 'Session verification unavailable' }),
            ),
          ),
    ),
    Effect.withSpan('auth.verify_session', { attributes }),
  );

export const permissionRefusal = (
  shared: ReadonlySet<string>,
  principal: Principal,
  label: Label,
): string | null => {
  if (principal.kind === 'session') return null;
  if (label.kind === 'required') {
    return "This call is not open to someone else's app";
  }
  const { name } = label.permission;
  return shared.has(name) && principal.scopes.includes(name)
    ? null
    : `Permission required: ${name}`;
};

export const labelOf = (label: Option.Option<Label>): Label =>
  Option.getOrElse(label, () => ({ kind: 'required' as const }));

export const callerOf = (
  resolved: Resolution | null,
  request: Request,
): Effect.Effect<Principal, Unauthenticated | AccountChanged> =>
  Effect.gen(function* () {
    if (resolved === null) {
      return yield* new Unauthenticated({ reason: 'Authentication required' });
    }
    const { principal } = resolved;
    const expected = request.headers.get(EXPECT_USER);
    if (
      expected !== null &&
      bearerToken(request.headers) === null &&
      expected !== principal.user.id
    ) {
      yield* Effect.logInfo('Active Account changed');
      return yield* new AccountChanged({
        reason: 'The Active Account is not the expected User',
      });
    }
    return principal;
  });

export const admit = (
  guard: Guard,
  resolved: Resolution | null,
  request: Request,
  label: Label,
): Effect.Effect<Principal, Unauthenticated | AccountChanged | Forbidden> =>
  Effect.flatMap(callerOf(resolved, request), (principal) => {
    const refusal = permissionRefusal(sharedNames(guard), principal, label);
    return refusal === null
      ? Effect.succeed(principal)
      : Effect.fail(new Forbidden({ reason: refusal }));
  });

export const checkPolicies = (
  principal: Principal,
  attributes: Attributes,
): Effect.Effect<void, Forbidden> =>
  Effect.gen(function* () {
    const policies = yield* Policies;
    if (policies.length === 0) return;
    yield* Effect.forEach(policies, (check) => check(principal), {
      discard: true,
    }).pipe(
      Effect.tap(() =>
        Effect.annotateCurrentSpan('auth.policy.outcome', 'allowed'),
      ),
      Effect.tapError(() =>
        Effect.annotateCurrentSpan('auth.policy.outcome', 'denied').pipe(
          Effect.andThen(Effect.logDebug('Authorization policy denied')),
        ),
      ),
      Effect.withSpan('auth.evaluate_policy', { attributes }),
    );
  });
