import { Effect, Layer } from 'effect';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  answering,
  CLOUD,
  cloudAs,
  reportOf,
  runningAll,
  setUp,
  signInWithTodos,
  type User,
} from '@kestack/connect-cloud/testing';
import {
  cloudLayer,
  Pages,
  pagesLayer,
  Place,
  SignIns,
} from '@kestack/connect-hub/testing';

type Local = NonNullable<Place['Service']['phone']>;

let signedIn: User | null = null;

beforeAll(async () => {
  await setUp();
  vi.stubGlobal('location', new URL(`${CLOUD}/`));
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    cloudAs(signedIn)(new Request(input, init)),
  );
});

afterAll(() => vi.unstubAllGlobals());

afterEach(() => answering.clear());

const PAGE = `<!doctype html>
<link rel="stylesheet" href="ui.css">
<div id="root"></div>
<script type="module" src="ui.mjs"></script>
`;

const serving = (computer: string) =>
  answering.set(`${computer}.tunnel.test`, async (request) => {
    const path = new URL(request.url).pathname;
    const files: Record<string, string> = {
      '/plugins/todos/ui/index.html': PAGE,
      '/plugins/todos/ui/ui.mjs': 'export {}',
      '/plugins/todos/ui/ui.css': 'body{}',
    };
    return Object.hasOwn(files, path)
      ? new Response(files[path])
      : new Response('Not found', { status: 404 });
  });

const shellOf = () => {
  const pages = new Map<
    string,
    {
      readonly version: string;
      readonly entry: string;
      readonly files: Map<string, string>;
    }
  >();
  const local: Local = {
    _tag: 'Local',
    via: 'WKURLSchemeHandler',
    install: ({ name, manifestUrl, headers }) =>
      Effect.promise(async () => {
        const manifest = (await (
          await fetch(manifestUrl, { headers: { ...headers } })
        ).json()) as {
          readonly version: string;
          readonly entry: string;
          readonly files: ReadonlyArray<{ readonly path: string }>;
        };
        if (pages.get(name)?.version === manifest.version)
          return {
            name,
            version: manifest.version,
            installedAt: 1,
            fresh: false,
          };
        const files = new Map<string, string>();
        for (const { path } of manifest.files) {
          const answer = await fetch(new URL(path, manifestUrl), {
            headers: { ...headers },
          });
          expect([path, answer.status]).toEqual([path, 200]);
          files.set(path, await answer.text());
        }
        pages.set(name, { ...manifest, files });
        return { name, version: manifest.version, installedAt: 1, fresh: true };
      }),
    list: Effect.sync(() =>
      [...pages].map(([name, { version }]) => ({
        name,
        version,
        installedAt: 1,
        url: `kestack-page://${name}.kestack-page.invalid/`,
      })),
    ),
    remove: () => Effect.void,
    urlFor: (name) =>
      Effect.succeed(`kestack-page://${name}.kestack-page.invalid/`),
    useHub: () => Effect.void,
    resetHub: Effect.void,
    shown: Effect.void,
  };
  const served = (url: URL) => {
    const page = pages.get(url.host.replace('.kestack-page.invalid', ''));
    const path = url.pathname === '/' ? page?.entry : url.pathname.slice(1);
    return path === undefined ? undefined : page?.files.get(path);
  };
  const open = (framed: string) => {
    const html = served(new URL(framed)) ?? '';
    const wanted = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(
      ([, reference]) => new URL(reference!, framed),
    );
    return {
      html,
      missing: wanted
        .filter((url) => served(url) === undefined)
        .map(({ href }) => href),
    };
  };
  return { local, open };
};

const onPhone = <A>(
  user: User,
  local: Local,
  use: (pages: Pages['Service']) => Effect.Effect<A, unknown>,
) =>
  Effect.runPromise(
    Effect.flatMap(Pages, use).pipe(
      Effect.provide(
        pagesLayer.pipe(
          Layer.provideMerge(cloudLayer),
          Layer.provide(
            Layer.mergeAll(
              Layer.succeed(Place, Place.of({ phone: local, connect: CLOUD })),
              Layer.succeed(
                SignIns,
                SignIns.of({
                  bearer: () =>
                    Effect.succeed(user.bearer.replace('Bearer ', '')),
                }),
              ),
            ),
          ),
        ),
      ),
      Effect.scoped,
    ),
  );

const readyOn = (user: User, computer: string, version: string) =>
  runningAll(user, (m) =>
    m.Report(
      reportOf(computer, { versions: { todos: version }, ready: ['todos'] }),
    ),
  );

describe('a Plugin page kept on the phone, from Cloud’s Bundle', () => {
  it('opens whole where the Hub frames it, kept from one Computer and from another, offline, and after an update', async () => {
    const ada = await signInWithTodos('ada');
    signedIn = ada;
    const at = { plugin: 'todos', account: ada.id };
    const { local, open } = shellOf();
    await readyOn(ada, 'n1', '1.0.0');
    serving('n1');
    const first = await onPhone(ada, local, (pages) => pages.install(at));
    expect(open(first.url)).toEqual({ html: PAGE, missing: [] });

    answering.set('n1.tunnel.test', async () => {
      throw new Error('no answer');
    });
    await readyOn(ada, 'n2', '1.0.0');
    serving('n2');
    const again = await onPhone(ada, local, (pages) => pages.install(at));
    expect(open(again.url)).toEqual({ html: PAGE, missing: [] });

    const kept = await onPhone(ada, local, (pages) => pages.kept('todos'));
    expect(open(kept!.url)).toEqual({ html: PAGE, missing: [] });

    await readyOn(ada, 'n2', '1.1.0');
    const updated = await onPhone(ada, local, (pages) => pages.install(at));
    expect(updated.version).toBe('1.1.0');
    expect(open(updated.url)).toEqual({ html: PAGE, missing: [] });
  });
});
