# use-effect-ts

React hooks that run Effect programs inside a component's lifetime.

## Big picture

Running an Effect from a React component raises two questions: who owns the fiber, and what happens on unmount. Calling `Effect.runPromise` in an event handler leaves fibers running after the component is gone and lets a stale result update unmounted state. These hooks tie every run to a `Scope` the component owns, so unmount interrupts in-flight fibers and closes their resources.

They cover imperative runs: fire-and-forget, latest-wins, and one-at-a-time queues, plus a lifecycle hook for a long-lived Effect and a scope hook for custom runners.

Each hook is a file in `src/`. `useRunEffect` and `useRunEffectLatest` own their fibers through `useLazyScope`, whose scope exists from the first call, not from the first commit. So they work inside a mount effect and in a handler of the first render, and a component React remounts gets a new scope. A new way to run an Effect is a new hook in `src/`. Version history is in [CHANGELOG.md](./CHANGELOG.md). Its first consumer, the former `apps/alchemy-console`, shows every hook in a real app; it is kept at the tag `alchemy-console-old`.

## Install

```sh
pnpm add use-effect-ts
```

Peer dependencies:

- `effect`: the hooks accept Effects and manage Effect fibers and scopes.
- `react`: the hooks are built on `useEffect`, `useRef`, `useCallback`, and `useState`.

## Exports

### `use-effect-ts`

| Export                  | What it does                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `useRunEffect`          | Returns a function that runs the given Effect factory as a fiber owned by the component; every fiber is interrupted on unmount. |
| `useRunEffectLatest`    | Like `useRunEffect`, but starting a new run interrupts the previous one.                                                        |
| `useRunEffectQueue`     | Like `useRunEffect`, but runs one call at a time in order; later calls wait in a queue.                                         |
| `useComponentLifecycle` | Forks a scoped Effect on mount and interrupts it and closes its scope on unmount or when `deps` change.                         |
| `useComponentScope`     | Creates a `Scope.Closeable` on mount, hands it to an optional setup callback, and closes it on unmount.                         |
| `useEventCallback`      | Returns a stable callback that always calls the latest version of the given function.                                           |

## Usage

### Own a connection for the life of a provider

Lifted from the former `apps/alchemy-console` (tag `alchemy-console-old`). The RPC runtime is acquired when the provider mounts and disposed when it unmounts, and errors land in component state.

```tsx
import { Cause, Effect } from 'effect';
import { createContext, useState } from 'react';
import type { ReactNode } from 'react';
import { useComponentLifecycle } from 'use-effect-ts';
import { makeRpcRuntime } from '../../connections/rpc/index.ts';

type Connection =
  | { status: 'connecting' }
  | { status: 'ready'; runtime: ReturnType<typeof makeRpcRuntime> }
  | { status: 'error'; message: string };

const RpcContext = createContext<Connection>({ status: 'connecting' });

export function RpcProvider({ children }: { children: ReactNode }) {
  const [connection, setConnection] = useState<Connection>({
    status: 'connecting',
  });

  useComponentLifecycle(
    Effect.gen(function* () {
      const runtime = yield* Effect.acquireRelease(
        Effect.sync(() => makeRpcRuntime('/rpc')),
        (runtime) => runtime.disposeEffect,
      );
      yield* runtime.contextEffect;
      yield* Effect.sync(() => setConnection({ status: 'ready', runtime }));
    }).pipe(
      Effect.catchCause((cause) =>
        Effect.sync(() =>
          setConnection({ status: 'error', message: Cause.pretty(cause) }),
        ),
      ),
    ),
  );

  return <RpcContext value={connection}>{children}</RpcContext>;
}
```

- `useComponentLifecycle` forks the Effect with a fresh `Scope` on mount.
- `Effect.acquireRelease` registers the release in that scope, so unmount disposes the runtime.
- The Effect must not require services; provide them before passing it in.
- Pass `{ deps }` to restart the Effect when an input changes.

### Run an action from a click

From the same app: `useRunEffect` runs a sign-in from a button and stops it on unmount.

```tsx
import { Effect } from 'effect';
import { useState } from 'react';
import { useRunEffect } from 'use-effect-ts';

function useAuthAction(
  signIn: () => Promise<{ error?: { message?: string } }>,
) {
  const [error, setError] = useState<string | null>(null);
  const run = useRunEffect(() =>
    Effect.tryPromise(signIn).pipe(
      Effect.match({
        onSuccess: (result) => {
          if (result.error) setError(result.error.message ?? 'Sign in failed.');
        },
        onFailure: () => setError('The sign-in service did not respond.'),
      }),
    ),
  );
  return { error, start: () => void run() };
}
```

- `useRunEffect` returns a stable function; calling it forks a fiber in the component's `FiberSet` and resolves with an `Exit`.
- Unmount interrupts every fiber in the set, so late results never touch state.
