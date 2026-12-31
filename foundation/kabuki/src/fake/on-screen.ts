import { Effect } from 'effect';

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
