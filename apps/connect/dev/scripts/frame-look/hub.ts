import { Effect, Layer, ManagedRuntime, Stream } from 'effect';
import type {
  Bundle,
  BundleFile,
} from '@kestack/connect-cloud-contract/forward';
import { HostRefused, noPhoneState } from '@kestack/connect-host-contract';
import {
  Accounts,
  Agents,
  Cloud,
  type Computer,
  Frames,
  framesLayer,
  Pages,
  pagesLayer,
  Phone,
  Place,
} from '@kestack/connect-hub/testing';

const ACCOUNT = 'ada';

const away = (why: string) => Effect.fail(new HostRefused({ why }));

const listed = (plugin: string, title: string): Computer => ({
  id: 'mac',
  name: 'My Mac',
  reported: 'darwin',
  kind: null,
  online: true,
  lastSeen: Date.now(),
  outdated: false,
  plugins: [
    {
      plugin,
      title,
      on: true,
      runner: 'process',
      running: true,
      status: null,
      update: null,
      takesLinks: false,
      version: 'look',
    },
  ],
});

const cloudOf = (plugin: string, title: string, bundleUrl: string) => {
  const base = new URL('.', bundleUrl);
  const listing = Stream.concat(
    Stream.make({
      _tag: 'Listed' as const,
      computers: [listed(plugin, title)],
      plugins: [],
    }),
    Stream.never,
  );
  return {
    listing: () => listing,
    bundle: () =>
      Effect.promise(
        async () => (await (await fetch(bundleUrl)).json()) as Bundle,
      ),
    bundleFile: (_: unknown, file: BundleFile) =>
      Effect.promise(
        async () =>
          new Uint8Array(
            await (await fetch(new URL(file.path, base))).arrayBuffer(),
          ),
      ),
    call: () => away('This look has no Computer behind it.'),
    stream: () => Stream.fail(new HostRefused({ why: 'No Computer here.' })),
    change: () => Effect.void,
    readFile: () => Stream.fail(new HostRefused({ why: 'No Computer here.' })),
    fileLink: () => away('No Computer here.'),
  } as unknown as Cloud['Service'];
};

const phone = {
  offers: Effect.succeed(noPhoneState.offers),
  state: () => Stream.concat(Stream.make(noPhoneState), Stream.never),
  feel: () => Effect.void,
  notify: () => Effect.void,
  shared: Stream.never,
} as unknown as Phone['Service'];

const agents = new Proxy(
  {},
  { get: () => () => Effect.fail({ _tag: 'Away', why: 'No agent here.' }) },
) as Agents['Service'];

const accounts = {
  state: Stream.concat(
    Stream.make({ _tag: 'Ready', accounts: [{ id: ACCOUNT }] }),
    Stream.never,
  ),
} as unknown as Accounts['Service'];

export interface Open {
  readonly plugin: string;
  readonly title: string;
  readonly loader: 'web' | 'native';
  readonly served: string;
}

const open = async ({ plugin, title, loader, served }: Open) => {
  const services = Layer.mergeAll(
    Layer.succeed(Cloud, cloudOf(plugin, title, `${served}bundle.json`)),
    Layer.succeed(Phone, phone),
    Layer.succeed(Agents, agents),
    Layer.succeed(Accounts, accounts),
    Layer.succeed(Place, { phone: null, connect: location.origin }),
  );
  const layer = framesLayer.pipe(
    Layer.provideMerge(pagesLayer),
    Layer.provide(services),
  );
  const runtime = ManagedRuntime.make(layer);
  const frame = document.createElement('iframe');
  frame.setAttribute('data-app-frame', `${plugin}/${ACCOUNT}`);
  if (loader === 'web') {
    const { url } = await runtime.runPromise(
      Effect.flatMap(Pages, ({ build }) => build({ plugin, account: ACCOUNT })),
    );
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.src = url;
  } else frame.src = `${served}index.html?connect-version=look`;
  await runtime.runPromise(
    Effect.gen(function* () {
      yield* Frames;
    }),
  );
  const ready = new Promise<void>((resolve) => {
    void runtime.runFork(
      Effect.flatMap(Frames, ({ events }) =>
        Stream.runForEach(events({ plugin, account: ACCOUNT }), (event) =>
          Effect.sync(() => {
            if (event._tag === 'Ready') resolve();
          }),
        ),
      ),
    );
  });
  document.getElementById('frame')!.replaceChildren(frame);
  await ready;
};

const theme = (name: string) =>
  window.dispatchEvent(new CustomEvent('ui-theme:switch', { detail: name }));

Object.assign(window, { look: { open, theme } });
