import { Effect, FiberMap, Layer, Option, Queue, Schema, Stream } from 'effect';
import { FrameBoot } from '@kestack/connect-host-contract';
import { Accounts } from '../../accounts/contract/index.ts';
import { Agents } from '../../agents/contract/index.ts';
import { Cloud } from '../../cloud/contract/index.ts';
import { Pages } from '../../pages/contract/index.ts';
import { Phone } from '../../phone/contract/index.ts';
import { type FrameAt, Frames } from '../contract/index.ts';
import { makeBoard } from './board.ts';
import { frameOf } from './handshake.ts';
import { serveHost } from './host.ts';
import { spaceStream } from './space.ts';
import { themeHere } from './theme.ts';

const WAITING_MAX = 256;

const NO_PORT = 'The page connected without handing over its port.';

const bootOf = Schema.decodeUnknownOption(FrameBoot);

const keyOf = ({ plugin, account }: FrameAt) => `${plugin}/${account}`;

const signedInOf = (accounts: Accounts['Service']) =>
  accounts.state.pipe(
    Stream.flatMap((state) =>
      state._tag === 'Checking'
        ? Stream.empty
        : Stream.make(state.accounts.map(({ id }) => id)),
    ),
  );

export const framesLayer = Layer.effect(
  Frames,
  Effect.gen(function* () {
    const board = yield* makeBoard;
    const hosting = {
      cloud: yield* Cloud,
      phone: yield* Phone,
      agents: yield* Agents,
      local: yield* Effect.flatMap(Pages, ({ local }) => local),
      board,
      signedIn: signedInOf(yield* Accounts),
    };
    const connections = yield* FiberMap.make<string>();

    const connect = (
      at: FrameAt,
      frame: HTMLIFrameElement,
      port: MessagePort,
    ) =>
      FiberMap.run(
        connections,
        keyOf(at),
        Layer.build(
          serveHost(port, {
            ...hosting,
            at,
            around: { space: spaceStream(frame), theme: themeHere },
          }),
        ).pipe(
          Effect.andThen(board.emit(at, { _tag: 'Connected' })),
          Effect.andThen(Effect.never),
          Effect.scoped,
        ),
        { startImmediately: true },
      );

    const heard = (event: MessageEvent) => {
      const boot = bootOf(event.data);
      if (Option.isNone(boot)) return Effect.void;
      const found = frameOf(event);
      if (found === null) return Effect.void;
      if (boot.value._tag === 'FrameFailed')
        return board.emit(found.at, { _tag: 'Failed', why: boot.value.why });
      const brought = event.ports?.[0];
      return brought === undefined
        ? board.emit(found.at, { _tag: 'Failed', why: NO_PORT })
        : connect(found.at, found.frame, brought);
    };

    if (typeof document !== 'undefined') {
      const incoming = yield* Queue.sliding<MessageEvent>(WAITING_MAX);
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          const listener = (event: MessageEvent) => {
            Queue.offerUnsafe(incoming, event);
          };
          addEventListener('message', listener);
          return listener;
        }),
        (listener) =>
          Effect.sync(() => removeEventListener('message', listener)),
      );
      yield* Effect.forkScoped(
        Effect.forever(Effect.flatMap(Queue.take(incoming), heard)),
      );
    }

    return Frames.of({
      events: board.events,
      showInstalled: board.showing('installed'),
      showLinks: board.showing('links'),
      showVersion: board.showing('version'),
    });
  }),
);

export { makeBoard } from './board.ts';
export { serveHost } from './host.ts';
export type { Board } from './board.ts';
export type { Around, Hosting } from './host.ts';
