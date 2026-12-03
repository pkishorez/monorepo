import { type ReactNode, useEffect, useState } from 'react';
import { Cause, Effect, Fiber } from 'effect';
import { client } from '@kestack/rpc-toolkit/rpc/message-port';
import { SandboxApi } from '../contract/sandbox-api/index.js';
import {
  failedLine,
  HostProvider,
  type HostWires,
  type PluginPage,
  useHost,
  whyOf,
} from './page.js';
import { applyTheme, openPorts } from './sandbox.js';

type Opening =
  | { readonly _tag: 'Connecting' }
  | { readonly _tag: 'Failed'; readonly why: string }
  | { readonly _tag: 'Ready'; readonly wires: HostWires };

function Themed({ children }: { readonly children: ReactNode }) {
  const { state } = useHost();
  useEffect(() => {
    Effect.runSync(applyTheme(state.theme, state.palette));
  }, [state.theme, state.palette]);
  return children;
}

export function SandboxRoot({
  page,
  connecting = null,
  failed = failedLine,
}: {
  readonly page: PluginPage;
  readonly connecting?: ReactNode;
  readonly failed?: (why: string) => ReactNode;
}) {
  const [opening, setOpening] = useState<Opening>({ _tag: 'Connecting' });
  useEffect(() => {
    const fiber = Effect.runFork(
      Effect.gen(function* () {
        const ports = yield* openPorts;
        const wires: HostWires = {
          host: client(SandboxApi, ports.host),
          api: client(page.api, ports.api),
          account: null,
        };
        yield* Effect.sync(() => setOpening({ _tag: 'Ready', wires }));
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
      Effect.runFork(Fiber.interrupt(fiber));
    };
  }, [page]);
  switch (opening._tag) {
    case 'Connecting':
      return connecting;
    case 'Failed':
      return failed(opening.why);
    case 'Ready':
      return (
        <HostProvider
          page={page}
          wires={opening.wires}
          connecting={connecting}
          failed={failed}
        >
          <Themed>
            <page.Page />
          </Themed>
        </HostProvider>
      );
  }
}
