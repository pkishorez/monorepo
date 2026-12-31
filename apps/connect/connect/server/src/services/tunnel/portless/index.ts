import { execFile } from 'node:child_process';
import { Effect, Layer } from 'effect';
import { Tunnel, TunnelFailed } from '../contract/index.ts';

const portless = (...args: ReadonlyArray<string>) =>
  Effect.callback<string, TunnelFailed>((resume) => {
    execFile('portless', [...args], (error, out, err) =>
      resume(
        error === null
          ? Effect.succeed(out.trim())
          : Effect.fail(
              new TunnelFailed({ message: err.trim() || error.message }),
            ),
      ),
    );
  });

export const portlessTunnelLayer = (local: string, under: string) => {
  const { port } = new URL(local);
  const name = `${port}.${under}`;
  return Layer.succeed(Tunnel)({
    open: Effect.acquireRelease(portless('alias', name, port), () =>
      Effect.ignore(portless('alias', '--remove', name)),
    ).pipe(
      Effect.andThen(portless('get', '--no-worktree', name)),
      Effect.map((address) => ({ address, closed: Effect.never })),
    ),
  });
};
