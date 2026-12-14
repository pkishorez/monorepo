import { Effect } from 'effect';
import type {
  Bundle,
  BundleFile,
} from '@kestack/connect-cloud-contract/forward';
import { UI_CSS_FILE, UI_FILE } from '@kestack/connect-plugin-contract/package';
import {
  type Forwarder,
  isOn,
  newestFirst,
  type Store,
} from '../services/index.js';
import {
  fromHub,
  notAllowed,
  NO_STORE,
  principalOf,
  problem,
  reads,
  signedOut,
  signInUnavailable,
  type WhoIs,
} from './answers.js';
import type { Forward } from './forward.js';

export const UI_PAGE = 'index.html';

const ICON = 'assets/icon.svg';

const UI_FILES: ReadonlyArray<{
  readonly name: string;
  readonly needed: boolean;
}> = [
  { name: UI_PAGE, needed: false },
  { name: UI_FILE, needed: true },
  { name: UI_CSS_FILE, needed: true },
  { name: ICON, needed: false },
];

const hex = (digest: ArrayBuffer) =>
  Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

const fileOf = async (
  path: string,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<BundleFile> => ({
  path,
  sha256: hex(await crypto.subtle.digest('SHA-256', bytes)),
  size: bytes.byteLength,
});

export const bundlePathOf = (computer: string, name: string) =>
  `c/${computer}/ui/${name}`;

export const bundleOver = (options: {
  readonly store: Pick<Store, 'computers' | 'plugins'>;
  readonly whoIs: WhoIs;
  readonly forward: Forward;
  readonly forwarder: Forwarder;
}) => {
  const { store, forward } = options;

  const fromComputer = (
    request: Request,
    user: string,
    plugin: string,
    computer: string,
    version: string,
  ) =>
    Effect.gen(function* () {
      const answers = yield* Effect.forEach(
        UI_FILES,
        ({ name, needed }) =>
          Effect.map(
            forward.toComputer(
              new Request(new URL(`/ui/${name}`, request.url)),
              { user, plugin, computer, rest: `/ui/${name}` },
            ),
            (answer) => ({ name, needed, answer }),
          ),
        { concurrency: 'unbounded' },
      );
      const missing = answers.find(
        ({ needed, answer }) => needed && !answer.ok,
      );
      if (missing !== undefined) return missing.answer;
      const kept = answers.filter(({ answer }) => answer.ok);
      const files = yield* Effect.promise(() =>
        Promise.all(
          kept.map(async ({ name, answer }) =>
            fileOf(
              bundlePathOf(computer, name),
              new Uint8Array(await answer.arrayBuffer()),
            ),
          ),
        ),
      );
      const page = kept.some(({ name }) => name === UI_PAGE);
      const bundle: Bundle = {
        name: plugin,
        version,
        entry: bundlePathOf(computer, page ? UI_PAGE : UI_FILE),
        files,
      };
      return Response.json(bundle, { headers: NO_STORE });
    });

  const bundleOf = (request: Request, user: string, plugin: string) =>
    Effect.gen(function* () {
      const entry = (yield* store.plugins.list(user)).find(
        ({ name }) => name === plugin,
      );
      if (entry === undefined)
        return problem(
          404,
          'PluginNotFound',
          `${plugin} is not on your Plugin list.`,
        );
      const serving = newestFirst(
        (yield* store.computers.list(user)).filter(
          (computer) =>
            isOn(entry, computer.id) && options.forwarder.online(computer),
        ),
        plugin,
      );
      let answer = problem(
        503,
        'NoComputerOnline',
        `No Computer that runs ${plugin} is online.`,
      );
      for (const computer of serving) {
        const version = computer.versions[plugin] || null;
        if (version === null) continue;
        answer = yield* fromComputer(
          request,
          user,
          plugin,
          computer.id,
          version,
        );
        if (answer.status < 500) break;
      }
      return answer;
    });

  return async (request: Request, plugin: string): Promise<Response> => {
    if (!reads(request.method)) return notAllowed('GET, HEAD');
    if (!fromHub(request))
      return problem(403, 'NotTheHub', 'Only the Hub may fetch a Bundle.');
    const principal = await principalOf(request, options.whoIs);
    if (principal === undefined) return signInUnavailable();
    if (principal === null) return signedOut();
    return Effect.runPromise(bundleOf(request, principal.user.id, plugin));
  };
};
