import { Effect } from 'effect';

export const networkBack = Effect.callback<void>((resume) => {
  const back = () => resume(Effect.void);
  addEventListener('online', back, { once: true });
  return Effect.sync(() => removeEventListener('online', back));
});
