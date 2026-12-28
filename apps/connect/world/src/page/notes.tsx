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
import { ConnectUiForAppUi } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import type {
  AppComputer,
  AppRelease,
  FileName,
  KeptFile,
} from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { client } from '@kestack/rpc-toolkit/rpc/message-port';
import { List } from '@kestack/web-platform/ui/blocks/list';
import { TitleDrawerUpdate } from '@kestack/web-platform/ui/blocks/title-drawer';
import { Button } from '@kestack/web-platform/ui/components/button';

class ConnectUi extends Context.Service<
  ConnectUi,
  RpcClient.FromGroup<typeof ConnectUiForAppUi, RpcClientError.RpcClientError>
>()('Notes/ConnectUi') {}

const connect = (port: MessagePort, world: Layer.Layer<never>) =>
  ManagedRuntime.make(
    Layer.effect(ConnectUi)(RpcClient.make(ConnectUiForAppUi)).pipe(
      Layer.provide(client(ConnectUiForAppUi, port)),
      Layer.provideMerge(world),
    ),
  );

const statusLine = ({ status }: KeptFile) => {
  switch (status._tag) {
    case 'Waiting':
      return 'Waiting for its Computer';
    case 'Downloading':
      return `Downloading ${Math.round((100 * status.done) / (status.total ?? status.done))}%`;
    case 'Kept':
      return 'On this device';
    case 'Failed':
      return `Failed: ${status.why}`;
  }
};

const VIDEO = { path: 'videos/first one.mp4', title: 'First video' };

export function Notes({
  port,
  world,
}: {
  readonly port: MessagePort;
  readonly world: Layer.Layer<never>;
}) {
  const [runtime] = useState(() => connect(port, world));
  const [computers, setComputers] = useState<ReadonlyArray<AppComputer>>([]);
  const [files, setFiles] = useState<ReadonlyArray<KeptFile>>([]);
  const [release, setRelease] = useState<AppRelease>({ update: null });
  const [covered, setCovered] = useState('');
  const [said, setSaid] = useState('');
  const [leave, setLeave] = useState<(() => void) | null>(null);

  useEffect(() => {
    const following = runtime.runFork(
      Effect.flatMap(ConnectUi, (connectUi) =>
        Effect.all(
          [
            Stream.runForEach(connectUi['Computers.Watch'](), (now) =>
              Effect.sync(() => setComputers(now.computers)),
            ),
            Stream.runForEach(connectUi['Files.Watch'](), (now) =>
              Effect.sync(() => setFiles(now.files)),
            ),
            Stream.runForEach(connectUi['Release.Watch'](), (now) =>
              Effect.sync(() => setRelease(now)),
            ),
            Stream.runForEach(connectUi['Screen.Watch'](), ({ safeArea }) =>
              Effect.sync(() =>
                setCovered(
                  [
                    safeArea.top,
                    safeArea.right,
                    safeArea.bottom,
                    safeArea.left,
                  ].join(' '),
                ),
              ),
            ),
          ],
          { concurrency: 'unbounded', discard: true },
        ),
      ),
    );
    return () => {
      void runtime
        .runPromise(Fiber.interrupt(following))
        .then(() => runtime.dispose());
    };
  }, [runtime]);

  const ask = <A, E>(
    call: (connectUi: ConnectUi['Service']) => Effect.Effect<A, E>,
    done: (answer: A) => Promise<string> | string,
  ) =>
    void runtime
      .runPromiseExit(Effect.flatMap(ConnectUi, call))
      .then(async (exit) =>
        setSaid(
          Exit.isSuccess(exit) ? await done(exit.value) : 'Connect refused it',
        ),
      );

  const enter = () => {
    const open = runtime.runFork(
      Effect.flatMap(ConnectUi, (connectUi) =>
        Stream.runDrain(connectUi['Screen.HoldUntilBack']()),
      ).pipe(Effect.andThen(Effect.sync(() => setLeave(null)))),
    );
    setLeave(() => () => {
      runtime.runFork(Fiber.interrupt(open));
      setLeave(null);
    });
  };

  const button = (name: string, press: () => void) => (
    <Button size="sm" variant="secondary" onClick={press}>
      {name}
    </Button>
  );

  const fileName = ({ computerId, path }: FileName) => ({ computerId, path });

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-4 text-label">
      <h1 className="text-screen">Notes</h1>
      <ul aria-label="Computers" className="flex flex-col gap-2">
        {computers.map(({ computerId, name, server }) => (
          <li key={computerId} className="flex items-center gap-3">
            <span className="flex-1">
              {name}: {server === null ? 'away' : 'here'}
            </span>
            {button(`Keep the video from ${name}`, () =>
              ask(
                (connectUi) =>
                  connectUi['Files.Keep']({ computerId, ...VIDEO }),
                () => 'Asked to keep it',
              ),
            )}
          </li>
        ))}
      </ul>
      <ul aria-label="Files" className="flex flex-col gap-2">
        {files.map((file) => (
          <li
            key={`${file.computerId} ${file.path}`}
            className="flex items-center gap-3"
          >
            <span className="flex-1">
              {VIDEO.title}: {statusLine(file)}
            </span>
            {button('Open the video', () =>
              ask(
                (connectUi) => connectUi['Files.Open'](fileName(file)),
                ({ file }) => file.text(),
              ),
            )}
            {button('Forget the video', () =>
              ask(
                (connectUi) => connectUi['Files.Forget'](fileName(file)),
                () => 'Forgot it',
              ),
            )}
          </li>
        ))}
      </ul>
      <p>Covered: {covered}</p>
      {leave === null
        ? button('Fill the screen', enter)
        : button('Leave the full screen', leave)}
      <p role="status">{said}</p>
      <List aria-label="About Notes">
        <TitleDrawerUpdate
          releasedAt={release.releasedAt}
          update={
            release.update && {
              ...release.update,
              line: `Restarts: ${release.update.restarts.join(', ')}`,
            }
          }
          check={release.check ?? { isChecking: false, problem: null }}
          onCheck={() =>
            ask(
              (connectUi) => connectUi['Release.Check'](),
              () => 'Asked to check',
            )
          }
          onUpdate={() =>
            ask(
              (connectUi) => connectUi['Release.Update'](),
              () => 'Asked to update',
            )
          }
        />
      </List>
    </div>
  );
}
