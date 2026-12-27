import { useEffect, useState } from 'react';
import {
  Context,
  Effect,
  Exit,
  Fiber,
  Layer,
  ManagedRuntime,
  Stream,
} from 'effect';
import { RpcClient } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import { CloudUiForConnectUi } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import type { Accounts } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { client } from '@kestack/rpc-toolkit/rpc/message-port';
import { Button } from '@kestack/web-platform/ui/components/button';

class CloudUi extends Context.Service<
  CloudUi,
  RpcClient.FromGroup<typeof CloudUiForConnectUi, RpcClientError.RpcClientError>
>()('StandIn/CloudUi') {}

const connect = (port: MessagePort, world: Layer.Layer<never>) =>
  ManagedRuntime.make(
    Layer.effect(CloudUi)(RpcClient.make(CloudUiForConnectUi)).pipe(
      Layer.provide(client(CloudUiForConnectUi, port)),
      Layer.provideMerge(world),
    ),
  );

export function StandIn({
  port,
  world,
}: {
  readonly port: MessagePort;
  readonly world: Layer.Layer<never>;
}) {
  const [runtime] = useState(() => connect(port, world));
  const [now, setNow] = useState<Accounts | null>(null);
  const [said, setSaid] = useState('');
  const [isBroken, setBroken] = useState(false);

  useEffect(() => {
    const following = runtime.runFork(
      Effect.flatMap(CloudUi, (cloudUi) =>
        Stream.runForEach(cloudUi.Accounts(), (accounts) =>
          Effect.sync(() => setNow(accounts)),
        ),
      ),
    );
    return () => {
      void runtime
        .runPromise(Fiber.interrupt(following))
        .then(() => runtime.dispose());
    };
  }, [runtime]);

  const button = <E,>(
    name: string,
    call: (cloudUi: CloudUi['Service']) => Effect.Effect<void, E>,
  ) => (
    <Button
      size="sm"
      variant="secondary"
      onClick={() =>
        void runtime
          .runPromiseExit(Effect.flatMap(CloudUi, call))
          .then((exit) =>
            setSaid(Exit.isSuccess(exit) ? '' : 'The Cloud UI refused it'),
          )
      }
    >
      {name}
    </Button>
  );

  if (isBroken) throw new Error('These screens broke');

  return (
    <main className="flex h-full flex-col items-start gap-4 bg-background p-4 text-label text-foreground">
      <h1 className="text-screen">Connect’s screens go here</h1>
      <p>Signed in as {now?.account.email}</p>
      {now?.problem != null && <p role="alert">{now.problem}</p>}
      {now?.accounts
        .filter(({ id }) => id !== now.account.id)
        .map(({ id, email }) => (
          <div key={id}>
            {button(`Show ${email}`, (cloudUi) =>
              cloudUi.ChangeAccounts({ ask: { _tag: 'SwitchTo', id } }),
            )}
          </div>
        ))}
      {button('Add an account', (cloudUi) =>
        cloudUi.ChangeAccounts({ ask: { _tag: 'Add' } }),
      )}
      {button('Sign out', (cloudUi) =>
        cloudUi.ChangeAccounts({ ask: { _tag: 'SignOut' } }),
      )}
      {button('Check the release', (cloudUi) => cloudUi.CheckRelease())}
      <Button size="sm" variant="secondary" onClick={() => setBroken(true)}>
        Break these screens
      </Button>
      <p role="status">{said}</p>
    </main>
  );
}
