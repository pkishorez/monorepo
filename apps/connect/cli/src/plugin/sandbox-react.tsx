import {
  createContext,
  type DependencyList,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react';
import { Cause, Effect, Exit, Fiber, Scope, Stream } from 'effect';
import type { Rpc, RpcGroup } from 'effect/rpc';
import type { SandboxState } from './custom.js';
import { applyTheme, connect, type Sandbox } from './sandbox.js';

export interface Connected<Rpcs extends Rpc.Any> extends Sandbox<Rpcs> {
  readonly state: SandboxState;
  readonly navigate: (path: string) => void;
  readonly run: <A, E>(effect: Effect.Effect<A, E>) => Promise<A>;
}

type Opening<Rpcs extends Rpc.Any> =
  | { readonly _tag: 'Connecting' }
  | { readonly _tag: 'Failed'; readonly why: string }
  | { readonly _tag: 'Ready'; readonly connected: Connected<Rpcs> };

const whyOf = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return typeof error === 'object' && error !== null && 'why' in error
    ? String(error.why)
    : error instanceof Error
      ? error.message
      : String(error);
};

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);

export function makeSandbox<Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
) {
  const Connection = createContext<Connected<Rpcs> | null>(null);

  function SandboxRoot({
    children,
    connecting = null,
    failed = (why) => why,
  }: {
    readonly children: ReactNode;
    readonly connecting?: ReactNode;
    readonly failed?: (why: string) => ReactNode;
  }) {
    const [opening, setOpening] = useState<Opening<Rpcs>>({
      _tag: 'Connecting',
    });
    useEffect(() => {
      const scope = Effect.runSync(Scope.make());
      const fiber = Effect.runFork(
        Effect.gen(function* () {
          const sandbox = yield* connect(group).pipe(Scope.provide(scope));
          const navigate = (path: string) => {
            void Effect.runPromise(
              Effect.ignore(sandbox.host.Navigate({ path, replace: false })),
            );
          };
          yield* Stream.runForEach(sandbox.host.Watch(), (state) =>
            Effect.andThen(
              applyTheme(state.theme, state.palette),
              Effect.sync(() =>
                setOpening({
                  _tag: 'Ready',
                  connected: { ...sandbox, state, navigate, run },
                }),
              ),
            ),
          );
        }).pipe(
          Effect.catchCause((cause) =>
            Cause.hasInterruptsOnly(cause)
              ? Effect.void
              : Effect.sync(() =>
                  setOpening({ _tag: 'Failed', why: whyOf(cause) }),
                ),
          ),
        ),
      );
      return () => {
        Effect.runFork(
          Effect.andThen(Fiber.interrupt(fiber), Scope.close(scope, Exit.void)),
        );
      };
    }, []);
    switch (opening._tag) {
      case 'Connecting':
        return connecting;
      case 'Failed':
        return failed(opening.why);
      case 'Ready':
        return (
          <Connection.Provider value={opening.connected}>
            {children}
          </Connection.Provider>
        );
    }
  }

  const useSandbox = (): Connected<Rpcs> => {
    const connected = useContext(Connection);
    if (connected === null)
      throw new Error('useSandbox is used outside its SandboxRoot');
    return connected;
  };

  const useLive = <A, E>(
    make: (api: Connected<Rpcs>['api']) => Stream.Stream<A, E>,
    deps: DependencyList,
  ): { readonly value: A | undefined; readonly failed: string | null } => {
    const { api } = useSandbox();
    const [value, setValue] = useState<A | undefined>(undefined);
    const [failed, setFailed] = useState<string | null>(null);
    useEffect(() => {
      const fiber = Effect.runFork(
        Stream.runForEach(make(api), (next) =>
          Effect.sync(() => {
            setValue(() => next);
            setFailed(null);
          }),
        ).pipe(
          Effect.catchCause((cause) =>
            Cause.hasInterruptsOnly(cause)
              ? Effect.void
              : Effect.sync(() => setFailed(whyOf(cause))),
          ),
        ),
      );
      return () => {
        Effect.runFork(Fiber.interrupt(fiber));
      };
    }, [api, ...deps]);
    return { value, failed };
  };

  return { SandboxRoot, useSandbox, useLive };
}
