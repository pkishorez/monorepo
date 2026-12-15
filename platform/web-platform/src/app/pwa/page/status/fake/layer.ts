import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { OnOutdated } from '@kestack/std-toolkit/replica';
import type { NewBuildState } from '@kestack/kabuki/pwa/fake';

export const RELOAD_AFTER = 1_500;

export const MOVING = 'Moving to the newest build…';

const notice = (text: string): void => {
  if (typeof document === 'undefined') return;
  const element = document.createElement('div');
  element.setAttribute('role', 'status');
  element.dataset['kestackFake'] = 'new-build';
  element.textContent = text;
  Object.assign(element.style, {
    position: 'fixed',
    left: '50%',
    bottom: '24px',
    transform: 'translateX(-50%)',
    zIndex: '2147483000',
    padding: '10px 16px',
    borderRadius: '8px',
    background: '#111',
    color: '#fff',
    font: '14px/1.4 system-ui, sans-serif',
    boxShadow: '0 4px 16px rgb(0 0 0 / 0.25)',
  } satisfies Partial<CSSStyleDeclaration>);
  document.body.append(element);
};

export const outdatedOver = (
  state: SubscriptionRef.SubscriptionRef<NewBuildState>,
) =>
  Layer.merge(
    Layer.effectDiscard(Effect.logDebug('kestack-fake: the New build fake')),
    Layer.effect(
      OnOutdated,
      Effect.gen(function* () {
        const scope = yield* Effect.scope;

        const move = Effect.gen(function* () {
          yield* SubscriptionRef.changes(state).pipe(
            Stream.filter(({ newer }) => newer),
            Stream.take(1),
            Stream.runDrain,
          );
          yield* SubscriptionRef.set(state, { newer: false });
          notice(MOVING);
          yield* Effect.sleep(RELOAD_AFTER);
          window.location.reload();
        });

        let asked = false;
        return Effect.suspend(() => {
          if (asked) return Effect.void;
          asked = true;
          return Effect.asVoid(Effect.forkIn(move, scope));
        });
      }),
    ),
  );
