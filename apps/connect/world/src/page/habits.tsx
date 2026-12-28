import { useEffect, useState } from 'react';
import { Effect, Fiber, Stream } from 'effect';
import type { Layer } from 'effect';
import type {
  AppComputer,
  AppRelease,
} from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { AppTitle } from '@kestack/connect-sdk/ui';
import { GestureProvider } from '@kestack/use-gesture';
import { Header } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Trail, TrailScreen } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { connect, ConnectUi } from './connect-port.ts';

const ABOUT = {
  name: 'Daily habits',
  description: 'What you keep doing, day by day',
};

const builtAs = (code: string) =>
  code.match(/([0-9a-f]{8})[0-9a-f]+\.mjs/)?.[1];

export function Habits({
  code,
  port,
  world,
}: {
  readonly code: string;
  readonly port: MessagePort;
  readonly world: Layer.Layer<never>;
}) {
  const [runtime] = useState(() => connect(port, world));
  const [computers, setComputers] = useState<ReadonlyArray<AppComputer> | null>(
    null,
  );
  const [release, setRelease] = useState<AppRelease>({ update: null });
  const [isOpen, setOpen] = useState(false);

  useEffect(() => {
    const following = runtime.runFork(
      Effect.flatMap(ConnectUi, (connectUi) =>
        Effect.all(
          [
            Stream.runForEach(connectUi['Computers.Watch'](), (now) =>
              Effect.sync(() => setComputers(now.computers)),
            ),
            Stream.runForEach(connectUi['Release.Watch'](), (now) =>
              Effect.sync(() => setRelease(now)),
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

  const ask = (
    call: 'Release.Check' | 'Release.Update' | 'Release.StopBuild',
  ) =>
    void runtime.runPromiseExit(
      Effect.flatMap(ConnectUi, (connectUi) => connectUi[call]()),
    );

  return (
    <GestureProvider>
      <div className="flex h-full">
        <Trail align="center">
          <TrailScreen name="Habits">
            <Page
              header={
                <Header>
                  <AppTitle
                    about={ABOUT}
                    computers={
                      computers && {
                        all: computers.map(({ computerId, name, server }) => ({
                          computerId,
                          name,
                          reachable: server !== null,
                        })),
                        chosen: null,
                      }
                    }
                    release={release}
                    open={isOpen}
                    onOpenChange={setOpen}
                    onChoose={() => {}}
                    onCheck={() => ask('Release.Check')}
                    onUpdate={() => ask('Release.Update')}
                    onStop={() => ask('Release.StopBuild')}
                  />
                </Header>
              }
            >
              <p>Screens {builtAs(code)}</p>
              <Button variant="secondary" onClick={() => setOpen(true)}>
                See its builds
              </Button>
            </Page>
          </TrailScreen>
        </Trail>
      </div>
    </GestureProvider>
  );
}
