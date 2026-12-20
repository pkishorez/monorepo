import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { NodeHttpServer, NodeRuntime } from '@effect/platform-node';
import { Config, Context, Effect, Layer, Ref } from 'effect';
import {
  HttpEffect,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
} from 'effect/http';
import { auth } from '@kestack/auth-toolkit/server';
import { authWorker } from '@kestack/auth-toolkit/worker';
import { memory } from '@kestack/auth-toolkit/worker/memory';
// oxlint-disable-next-line no-restricted-imports -- This Cloud is for tests and runs only on a developer's machine.
import { signInForTests } from '@kestack/auth-toolkit/worker/testing';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { connectTable } from './db/index.ts';
import { cloudHandler } from './handler.ts';
import { catalogLayer, memoryBucket } from './services/catalog/index.ts';
import { readReleaseList, releasesLayer } from './services/releases/index.ts';
import type { ReleaseList } from './services/releases/index.ts';
import {
  chooseConnect,
  listComputers,
  stopComputer,
} from './services/users/index.ts';

const ADA = { name: 'Ada', email: 'ada@kestack.test' };
const BROKEN = `console.error('Connect is broken on purpose');
process.exit(1);
`;

const { html, text, json, redirect, empty } = HttpServerResponse;

const built = (path: string) =>
  Effect.sync(() =>
    readFileSync(new URL(`../dist/${path}`, import.meta.url), 'utf8'),
  );

interface Published {
  readonly list: ReleaseList;
  readonly files: { readonly [path: string]: string };
}

class TestCloud extends Context.Service<TestCloud>()('Cloud/Test', {
  make: Effect.gen(function* () {
    const port = yield* Config.Number('PORT').pipe(Config.withDefault(14500));
    const site = `http://localhost:${port}`;
    const signIns = authWorker({
      url: site,
      secret: randomUUID(),
      google: { clientId: 'fake', clientSecret: 'fake' },
      cookieDomain: 'localhost',
      brand: { name: 'Connect, for tests' },
      database: memory(),
    });
    const ada = yield* Effect.promise(() => signInForTests(signIns, ADA));
    const list = yield* Effect.flatMap(built('releases.json'), readReleaseList);
    const { path, version: connectVersion } = list.connect[0];
    const connect = yield* built(`site${path}`);
    const published = yield* Ref.make<Published>({
      list,
      files: { [path]: connect },
    });
    return { port, site, signIns, ada, connect, connectVersion, published };
  }),
}) {}

const builtAs = (connect: string, built: string, version: string) => {
  const said = `version: ${JSON.stringify(built)}`;
  if (!connect.includes(said))
    throw new Error(`The Connect build does not say ${said}`);
  return connect.replace(said, `version: ${JSON.stringify(version)}`);
};

const publish = (version: string, content: string) =>
  Effect.gen(function* () {
    const { ada, published } = yield* TestCloud;
    const path = `/releases/connect/${version}/connect-server.mjs`;
    yield* Ref.update(published, ({ list, files }) => ({
      files: { ...files, [path]: content },
      list: {
        ...list,
        connect: [
          {
            version,
            path,
            sha256: createHash('sha256').update(content).digest('hex'),
            needsLauncher: list.connect[0].needsLauncher,
            provides: list.connect[0].provides,
          },
          ...list.connect.filter((release) => release.version !== version),
        ],
      } as const,
    }));
    yield* chooseConnect(ada.userId, version);
  });

const asAda = (path: string, init: RequestInit = {}) =>
  Effect.gen(function* () {
    const { ada, signIns, site } = yield* TestCloud;
    const headers = {
      'content-type': 'application/json',
      cookie: ada.header,
      origin: site,
    };
    const request = new Request(`${site}/api/auth${path}`, {
      ...init,
      headers,
    });
    const answered = yield* Effect.promise(() => signIns.handler(request));
    if (!answered.ok)
      return yield* Effect.die(
        new Error(yield* Effect.promise(() => answered.text())),
      );
  });

const approveSignIn = (code: string) =>
  Effect.andThen(
    asAda(`/device?user_code=${encodeURIComponent(code)}`),
    asAda('/device/approve', {
      method: 'POST',
      body: JSON.stringify({ userCode: code }),
    }),
  );

const button = (name: string, label: string, given: string) =>
  `<form method="post" action="/test/${name}/${encodeURIComponent(given)}"><button>${label}</button></form>`;

const whenPressed = <E, R>(
  name: string,
  work: (given: string) => Effect.Effect<void, E, R>,
) =>
  HttpRouter.add(
    'POST',
    `/test/${name}/:given`,
    Effect.gen(function* () {
      yield* work((yield* HttpRouter.params)['given'] ?? '');
      return redirect('/', { status: 303 });
    }),
  );

const buttons = Layer.mergeAll(
  whenPressed('sign-in', approveSignIn),
  whenPressed('publish', (version) =>
    Effect.flatMap(TestCloud, ({ connect, connectVersion }) =>
      publish(version, builtAs(connect, connectVersion, version)),
    ),
  ),
  whenPressed('publish-broken', (version) => publish(version, BROKEN)),
  whenPressed('stop', (id) =>
    Effect.flatMap(TestCloud, ({ ada }) =>
      Effect.asVoid(stopComputer(ada.userId, id)),
    ),
  ),
);

const adasComputers = Effect.flatMap(TestCloud, ({ ada }) =>
  listComputers(ada.userId),
);

const home = Effect.gen(function* () {
  const { list } = yield* Ref.get((yield* TestCloud).published);
  const computers = (yield* adasComputers).map(
    ({ computerId, ...computer }) =>
      `<pre>${JSON.stringify(computer, null, 2).replaceAll('<', '&lt;')}</pre>${button('stop', 'Stop it', computerId)}`,
  );
  return html(`<!doctype html>
<title>Connect's Cloud, for tests</title>
<h1>Connect's Cloud, for tests</h1>
<p>The newest Connect is ${list.connect[0].version}. Ada is the only User.</p>
${button('publish', 'Publish Connect 1.5, and choose it', '1.5.0')}
${button('publish-broken', 'Publish a broken Connect 1.6, and choose it', '1.6.0')}
<h2>Ada's Computers</h2>
${computers.join('\n')}`);
});

const signInPage = Effect.map(
  HttpServerRequest.HttpServerRequest,
  ({ url }) => {
    const { searchParams } = new URL(url, 'http://localhost');
    return html(
      button('sign-in', 'Sign in as Ada', searchParams.get('code') ?? ''),
    );
  },
);

const download = Effect.gen(function* () {
  const { files } = yield* Ref.get((yield* TestCloud).published);
  const { url } = yield* HttpServerRequest.HttpServerRequest;
  const file = files[new URL(url, 'http://localhost').pathname];
  return file === undefined ? empty({ status: 404 }) : text(file);
});

const pages = Layer.mergeAll(
  HttpRouter.add('GET', '/', home),
  HttpRouter.add('GET', '/device', signInPage),
  HttpRouter.add('GET', '/test/computers', Effect.flatMap(adasComputers, json)),
  HttpRouter.add('GET', '/releases/*', download),
);

const table = Memory.bind(connectTable).layer;

const APPS = new URL('../../apps/', import.meta.url);
const APP_FILES = ['app.json', 'server.mjs', 'ui.mjs'] as const;

const builtApps = () => {
  const objects: { [key: string]: string } = {};
  for (const folder of readdirSync(APPS)) {
    const dist = new URL(`${folder}/dist/`, APPS);
    if (!existsSync(new URL('app.json', dist))) continue;
    const { id, version } = JSON.parse(
      readFileSync(new URL('app.json', dist), 'utf8'),
    ) as { readonly id: string; readonly version: string };
    for (const file of APP_FILES)
      objects[`apps/${id}/${version}/${file}`] = readFileSync(
        new URL(file, dist),
        'utf8',
      );
  }
  return objects;
};

const asInProduction = Layer.unwrap(
  Effect.map(TestCloud, ({ published, signIns, site }) => {
    const guard = auth.rpc({
      url: site,
      service: {
        fetch: (input, init) => signIns.handler(new Request(input, init)),
      },
    });
    const releases = releasesLayer(
      Effect.map(Ref.get(published), ({ list }) => list),
      site,
    );
    const catalog = catalogLayer(memoryBucket(builtApps()), site);
    const answer = cloudHandler(
      guard,
      Layer.mergeAll(table, releases, catalog),
    );
    return Layer.mergeAll(
      HttpRouter.add(
        '*',
        '/api/auth/*',
        HttpEffect.fromWebHandler(signIns.handler),
      ),
      HttpRouter.add('*', '/*', HttpEffect.fromWebHandler(answer)),
    );
  }),
);

const listening = Layer.unwrap(
  Effect.map(TestCloud, ({ port }) =>
    NodeHttpServer.layer(createServer, { host: '127.0.0.1', port }),
  ),
);

NodeRuntime.runMain(
  Layer.launch(
    HttpRouter.serve(Layer.mergeAll(buttons, pages, asInProduction), {
      disableLogger: true,
    }).pipe(
      Layer.provide(listening),
      Layer.provide([table, Layer.effect(TestCloud)(TestCloud.make)]),
    ),
  ),
);
