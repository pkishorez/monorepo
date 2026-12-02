import { Cause, Effect, Exit } from 'effect';
import { useSandbox } from './sandbox.ts';

const isGone = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return (
    typeof error === 'object' &&
    error !== null &&
    '_tag' in error &&
    error._tag === 'CardNotFound'
  );
};

export const useCalls = () => {
  const { api, host, run } = useSandbox();
  const attempt = async <A, E>(
    effect: Effect.Effect<A, E>,
    failed: string,
  ): Promise<boolean> => {
    const exit = await run(Effect.exit(effect));
    if (Exit.isSuccess(exit)) return true;
    const text = isGone(exit.cause)
      ? 'That card is gone: it was deleted, maybe on another device.'
      : failed;
    void run(Effect.ignore(host.Toast({ text, tone: 'error' })));
    return false;
  };
  return { api, host, run, attempt };
};
