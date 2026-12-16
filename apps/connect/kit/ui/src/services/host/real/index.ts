import { Effect, Layer, Option, Schema, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  FRAME_CONNECT,
  FRAME_FAILED,
  type FrameBoot,
  FileToSave,
  HostRefused,
  HostRpc,
  isOutsideLink,
  noPhone,
  type SharedLink,
} from '@kestack/connect-host-contract';
import { isChatEvent } from '@kestack/connect-plugin-contract/shared';
import { client, type Port } from '@kestack/rpc-toolkit/rpc/message-port';
import { Host } from '../contract/index.js';

const refusedOf = (cause: unknown): HostRefused =>
  cause instanceof HostRefused
    ? cause
    : new HostRefused({
        why: cause instanceof Error ? cause.message : String(cause),
      });

const asRefused = <E>(cause: E): Exclude<E, { _tag: 'RpcClientError' }> =>
  (cause !== null &&
  typeof cause === 'object' &&
  '_tag' in cause &&
  cause._tag === 'RpcClientError'
    ? refusedOf(cause)
    : cause) as Exclude<E, { _tag: 'RpcClientError' }>;

const savable = Schema.decodeUnknownEffect(FileToSave);

const installVibrate = (feel: () => void) => {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.vibrate === 'function'
  )
    return () => {};
  const previous = Object.getOwnPropertyDescriptor(navigator, 'vibrate');
  Object.defineProperty(navigator, 'vibrate', {
    configurable: true,
    value: () => {
      feel();
      return true;
    },
  });
  return () => {
    if (previous === undefined)
      Reflect.deleteProperty(navigator as unknown as object, 'vibrate');
    else Object.defineProperty(navigator, 'vibrate', previous);
  };
};

const unseen = (links: Stream.Stream<ReadonlyArray<SharedLink>>) =>
  Stream.suspend(() => {
    const seen = new Set<string>();
    return links.pipe(
      Stream.flatMap((each) =>
        Stream.fromIterable(each.filter((link) => !seen.has(link.id))),
      ),
      Stream.tap((link) => Effect.sync(() => void seen.add(link.id))),
    );
  });

export const hostOver = (port: Port): Layer.Layer<Host> =>
  Layer.effect(
    Host,
    Effect.gen(function* () {
      const context = yield* Layer.build(client(HostRpc, port));
      const rpc = yield* RpcClient.make(HostRpc).pipe(
        Effect.provideContext(context),
      );
      const computers = rpc.Computers().pipe(Stream.orDie);
      const phone = rpc.Phone().pipe(Stream.orDie);
      const page = rpc.Page().pipe(Stream.orDie);
      const offers = Effect.map(Stream.runHead(phone), (first) =>
        Option.match(first, {
          onNone: () => noPhone,
          onSome: (state) => state.offers,
        }),
      ).pipe(Effect.orElseSucceed(() => noPhone));
      const feel: (typeof Host.Service)['feel'] = (touch) =>
        Effect.flatMap(offers, (now) =>
          now.feel ? Effect.ignore(rpc.Feel({ touch })) : Effect.void,
        );
      yield* Effect.acquireRelease(
        Effect.sync(() =>
          installVibrate(() => {
            Effect.runFork(feel('tap'));
          }),
        ),
        (restore) => Effect.sync(restore),
      );
      return Host.of({
        computers,
        storage: Stream.merge(page, computers).pipe(
          Stream.map(({ storage }) => storage),
          Stream.filter((storage) => storage !== undefined),
          Stream.runHead,
          Effect.map(Option.getOrElse(() => 'ephemeral' as const)),
        ),
        call: (asked) => rpc.Call(asked).pipe(Effect.mapError(asRefused)),
        stream: (asked) => rpc.Stream(asked).pipe(Stream.mapError(asRefused)),
        restart: (computer) =>
          rpc.Restart({ computer }).pipe(Effect.mapError(refusedOf)),
        readFile: (asked) =>
          rpc.ReadFile(asked).pipe(Stream.mapError(asRefused)),
        fileLink: (asked) =>
          rpc.FileLink(asked).pipe(Effect.mapError(asRefused)),
        agent: {
          choices: rpc.ChatChoices().pipe(Effect.mapError(refusedOf)),
          chats: rpc.Chats().pipe(Effect.mapError(refusedOf)),
          start: (input) =>
            rpc
              .ChatStart(input)
              .pipe(Stream.filter(isChatEvent), Stream.mapError(refusedOf)),
          send: (input) =>
            rpc
              .ChatSend(input)
              .pipe(Stream.filter(isChatEvent), Stream.mapError(refusedOf)),
          open: (input) =>
            rpc
              .ChatOpen(input)
              .pipe(Stream.filter(isChatEvent), Stream.mapError(refusedOf)),
          respond: (input) =>
            rpc.ChatRespond(input).pipe(Effect.mapError(refusedOf)),
          cancel: (input) =>
            rpc.ChatCancel(input).pipe(Effect.mapError(refusedOf)),
          notes: (computer) =>
            rpc.ChatNotes({ computer }).pipe(Effect.mapError(refusedOf)),
        },
        page,
        offers,
        ready: Effect.ignore(rpc.Drawn()),
        setFills: (immersive) => Effect.ignore(rpc.SetImmersive({ immersive })),
        feel,
        notify: ({ title, body }) =>
          Effect.flatMap(offers, (now) =>
            now.notify
              ? Effect.ignore(rpc.Notify({ title, body }))
              : Effect.void,
          ),
        links: unseen(phone.pipe(Stream.map((state) => state.links))),
        takeLink: (id) =>
          Effect.flatMap(offers, (now) =>
            now.links ? Effect.ignore(rpc.TakeLink({ id })) : Effect.void,
          ),
        downloads: phone.pipe(Stream.map((state) => state.downloads)),
        download: (input) =>
          rpc.Download(input).pipe(Effect.mapError(refusedOf)),
        readDownload: (input) =>
          rpc.ReadDownload(input).pipe(Effect.mapError(refusedOf)),
        removeDownload: (id) => Effect.ignore(rpc.RemoveDownload({ id })),
        openLink: (url) =>
          isOutsideLink(url)
            ? rpc.OpenLink({ url }).pipe(Effect.mapError(refusedOf))
            : Effect.fail(
                new HostRefused({
                  why: 'Only an http or https link opens outside the app',
                }),
              ),
        saveFile: (file) =>
          savable(file).pipe(
            Effect.mapError(
              () => new HostRefused({ why: 'This file cannot be saved' }),
            ),
            Effect.flatMap((checked) =>
              rpc.SaveFile(checked).pipe(Effect.mapError(refusedOf)),
            ),
          ),
        installed: page.pipe(
          Stream.map((state) => state.installed),
          Stream.changesWith(
            (one, other) => JSON.stringify(one) === JSON.stringify(other),
          ),
        ),
        checkForUpdate: rpc.CheckForUpdate().pipe(Effect.mapError(refusedOf)),
        updateNow: rpc.UpdateNow().pipe(Effect.mapError(refusedOf)),
        openSettings: (place) =>
          rpc.OpenSettings({ place }).pipe(Effect.mapError(refusedOf)),
        tidy: rpc.Tidy().pipe(Stream.orDie),
        tidied: (answer) => Effect.ignore(rpc.Tidied(answer)),
      });
    }),
  );

export const parentHub = (): Hub | null =>
  globalThis.window !== undefined &&
  globalThis.window.parent !== globalThis.window
    ? (globalThis.window.parent as unknown as Hub)
    : null;

export const NOT_FRAMED =
  'This page runs only inside Connect: open it from the Hub.';

export const connectToHub = (hub: Hub): Port => {
  const { port1, port2 } = new MessageChannel();
  hub.postMessage({ _tag: FRAME_CONNECT }, '*', [port2]);
  return port1;
};

export const tellHubFailed = (hub: Hub, why: string): void =>
  hub.postMessage({ _tag: FRAME_FAILED, why }, '*');

export interface Hub {
  readonly postMessage: (
    message: FrameBoot,
    targetOrigin: string,
    transfer?: Array<Transferable>,
  ) => void;
}
