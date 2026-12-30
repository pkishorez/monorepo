import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { Effect, RcMap } from 'effect';
import type { Browser, BrowserContext } from 'playwright-core';
import { BROWSER_SIZE } from '../../../rpc/workbench/contract/index.js';
import type { BrowserKind } from '../../../rpc/workbench/contract/index.js';
import type { OpenAsked, PlaywrightFailed } from '../contract/index.js';
import { attempt, failed } from './attempt.js';
import { LOOPBACK } from './kinds/kind.js';
import { KINDS } from './kinds/kinds.js';
import { download } from './program.js';

const freePort = attempt(
  () =>
    new Promise<number>((resolve, reject) => {
      const probe = createServer();
      probe.once('error', reject);
      probe.listen(0, LOOPBACK, () => {
        const { port } = probe.address() as AddressInfo;
        probe.close(() => resolve(port));
      });
    }),
);

const SHARED_FOR = '1 minute';

const TEMPORARY = '';

export interface Window {
  readonly context: BrowserContext;
  readonly port: number;
  readonly endpoint: string;
}

interface SharedBrowser {
  readonly browser: Browser;
  readonly port: number;
  readonly endpoint: string;
}

const launchOptions = (kind: BrowserKind, program: string, port: number) => ({
  args: KINDS[kind].args(port),
  executablePath: program,
  headless: true,
  handleSIGHUP: false,
  handleSIGINT: false,
  handleSIGTERM: false,
});

const windowOptions = async (kind: BrowserKind) => {
  const { device } = KINDS[kind];
  const { devices } = await import('playwright-core');
  return {
    ...(device === null ? {} : devices[device]),
    viewport: BROWSER_SIZE[kind],
  };
};

const engineFor = (kind: BrowserKind) =>
  Effect.promise(
    async () => (await import('playwright-core'))[KINDS[kind].engine],
  );

const closing = (one: { readonly close: () => Promise<void> }) =>
  Effect.promise(() => one.close().catch(() => undefined));

const reachable = (browser: Browser, kind: BrowserKind) =>
  Effect.map(
    attempt(() =>
      browser.bind(`DevTools ${kind}`, { host: LOOPBACK, port: 0 }),
    ),
    ({ endpoint }) => endpoint,
  );

const ownWindow = (kind: BrowserKind, program: string, profile: string) =>
  Effect.gen(function* () {
    const port = yield* freePort;
    const engine = yield* engineFor(kind);
    const context = yield* Effect.acquireRelease(
      attempt(async () =>
        engine.launchPersistentContext(profile, {
          ...launchOptions(kind, program, port),
          ...(await windowOptions(kind)),
        }),
      ),
      closing,
    );
    const browser = context.browser();
    if (browser === null)
      return yield* Effect.fail(failed(`${kind} closed as it opened.`));
    const endpoint = yield* reachable(browser, kind);
    return { context, port, endpoint } satisfies Window;
  });

const makeSharedBrowsers = Effect.gen(function* () {
  const shared: RcMap.RcMap<BrowserKind, SharedBrowser, PlaywrightFailed> =
    yield* RcMap.make({
      idleTimeToLive: SHARED_FOR,
      lookup: (kind: BrowserKind) =>
        Effect.gen(function* () {
          const program = yield* download(kind);
          const port = yield* freePort;
          const engine = yield* engineFor(kind);
          const browser = yield* Effect.acquireRelease(
            attempt(() => engine.launch(launchOptions(kind, program, port))),
            closing,
          );
          browser.once('disconnected', () =>
            Effect.runFork(RcMap.invalidate(shared, kind)),
          );
          return {
            browser,
            port,
            endpoint: yield* reachable(browser, kind),
          };
        }),
    });
  return shared;
});

const windowInShared = (
  shared: Effect.Success<typeof makeSharedBrowsers>,
  kind: BrowserKind,
) =>
  Effect.gen(function* () {
    const { browser, port, endpoint } = yield* RcMap.get(shared, kind);
    const context = yield* Effect.acquireRelease(
      attempt(async () => browser.newContext(await windowOptions(kind))),
      closing,
    );
    yield* attempt(() => context.newPage());
    return { context, port, endpoint } satisfies Window;
  });

export const makeWindows = Effect.map(
  makeSharedBrowsers,
  (shared) =>
    ({
      kind,
      program,
      profile,
    }: Pick<OpenAsked, 'kind' | 'program' | 'profile'>) =>
      profile === null && KINDS[kind].isShared
        ? windowInShared(shared, kind)
        : ownWindow(kind, program, profile ?? TEMPORARY),
);
