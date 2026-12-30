import { Effect } from 'effect';
import { clickOn, typeInto, usable, written } from './locator.ts';
import type { ClickStep, TypeStep } from './step.ts';

export const NO_SCREEN = 'needs a screen: play it in the browser';

export const later = (ms: number) =>
  Effect.callback<void>((resume) => {
    const timer = setTimeout(() => resume(Effect.void), ms);
    return Effect.sync(() => clearTimeout(timer));
  });

export const changedOn = (screen: ParentNode, test: () => boolean) =>
  Effect.callback<void>((resume) => {
    const observer = new MutationObserver(() => {
      if (test()) resume(Effect.void);
    });
    observer.observe(screen, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
    return Effect.sync(() => observer.disconnect());
  });

export const doOnScreen = (
  screen: ParentNode | undefined,
  step: ClickStep | TypeStep,
  timeout: number,
): Effect.Effect<string | undefined> =>
  Effect.gen(function* () {
    if (!screen) return NO_SCREEN;
    let found = usable(screen, step.locator);
    if ('reason' in found)
      yield* Effect.raceFirst(
        changedOn(screen, () => {
          found = usable(screen, step.locator);
          return !('reason' in found);
        }),
        later(timeout),
      );
    if ('reason' in found) return found.reason;
    if (step._tag === 'Click') {
      clickOn(found.element);
      return undefined;
    }
    const refused = typeInto(found.element, step.text);
    return refused === undefined
      ? undefined
      : `${written(step.locator)}: ${refused}`;
  });
