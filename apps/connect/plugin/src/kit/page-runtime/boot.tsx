import { Effect, Scope } from 'effect';
import { createRoot } from 'react-dom/client';
import type { AnyPluginServer } from '../../contract/index.js';
import { connectHost, pageOfHost } from '@kestack/connect-protocol/forward';
import type { PluginPage } from '../page.js';
import { type Frame, PageApp } from './app.js';
import { connectSource } from './connect.js';
import { type FakeComputer, fakeSource } from './fake.js';
import type { SharedLoaders } from './shared.js';
import type { PageChrome, PageSource } from './ui-host.js';

export interface BootOptions {
  readonly root: HTMLElement;
  readonly Frame: Frame;
  readonly chrome: PageChrome;
  readonly shared: SharedLoaders;
  readonly worker?: string | null;
}

const SERVICE_WORKER = '/sw.js';

const connectOrigin = (page: NonNullable<ReturnType<typeof pageOfHost>>) =>
  `${location.protocol}//${connectHost(page)}${location.port === '' ? '' : `:${location.port}`}`;

const started = (make: Effect.Effect<PageSource, unknown, Scope.Scope>) =>
  Effect.runPromise(
    Effect.flatMap(Scope.make(), (scope) => Scope.provide(make, scope)),
  );

const registerWorker = (url: string | null) => {
  if (url === null || !('serviceWorker' in navigator)) return;
  void navigator.serviceWorker.register(url).catch(() => undefined);
};

export const bootPage = async (options: BootOptions): Promise<void> => {
  const { Frame, chrome } = options;
  const root = createRoot(options.root);
  const page = pageOfHost(location.hostname);
  if (page === null) {
    root.render(<Frame phase={{ _tag: 'NotAPage' }} />);
    return;
  }
  root.render(<Frame phase={{ _tag: 'Opening' }} />);
  registerWorker(
    options.worker === undefined ? SERVICE_WORKER : options.worker,
  );
  const source = await started(
    connectSource({
      page,
      connect: connectOrigin(page),
      shared: options.shared,
    }),
  );
  root.render(<PageApp source={source} Frame={Frame} chrome={chrome} />);
};

export interface DevOptions {
  readonly root: HTMLElement;
  readonly page: PluginPage;
  readonly server: AnyPluginServer;
  readonly Frame: Frame;
  readonly chrome: PageChrome;
  readonly computers?: ReadonlyArray<FakeComputer>;
}

export const devPage = async (options: DevOptions): Promise<void> => {
  const root = createRoot(options.root);
  const { Frame, chrome } = options;
  root.render(<Frame phase={{ _tag: 'Opening' }} />);
  const source = await started(
    fakeSource({
      page: options.page,
      server: options.server,
      ...(options.computers === undefined
        ? {}
        : { computers: options.computers }),
    }),
  );
  root.render(<PageApp source={source} Frame={Frame} chrome={chrome} />);
};
