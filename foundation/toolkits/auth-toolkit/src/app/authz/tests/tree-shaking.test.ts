import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, type Plugin } from 'vite';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const pkg = JSON.parse(
  readFileSync(path.join(root, 'package.json'), 'utf8'),
) as {
  readonly name: string;
  readonly exports: Record<string, { readonly default: string }>;
};

const doors = Object.entries(pkg.exports).flatMap(
  ([key, { default: file }]) => {
    const source = path.join(
      root,
      file.replace(/^\.\/dist\//, 'src/').replace(/\.js$/, '.ts'),
    );
    return existsSync(source)
      ? [
          {
            find: new RegExp(
              `^${`${pkg.name}${key.slice(1)}`.replace(/[/.-]/g, '\\$&')}$`,
            ),
            replacement: source,
          },
        ]
      : [];
  },
);

const ENTRY = '\0tree-shaking-entry.js';

const bundle = async (code: string) => {
  const entry: Plugin = {
    name: 'tree-shaking-entry',
    resolveId: (id) => (id === ENTRY ? id : undefined),
    load: (id) => (id === ENTRY ? code : undefined),
  };
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    root,
    plugins: [entry],
    resolve: { alias: doors },
    build: {
      write: false,
      minify: false,
      rollupOptions: {
        input: ENTRY,
        external: [],
        preserveEntrySignatures: 'strict',
      },
    },
  });
  const outputs = Array.isArray(result) ? result : [result];
  const chunks = outputs.flatMap((output) =>
    'output' in output
      ? output.output.filter((file) => file.type === 'chunk')
      : [],
  );
  const modules = chunks.flatMap((chunk) => chunk.moduleIds);
  return {
    code: chunks.map((chunk) => chunk.code).join('\n'),
    has: (fragment: string) => modules.some((id) => id.includes(fragment)),
  };
};

const HTTP_API_BUILDER = '/effect/dist/http-api/HttpApiBuilder.';
const AI = '/effect/dist/ai/';
const GUARD = `Guard.make({
         name: 'Api',
         authWorker: 'https://auth.test',
         address: 'https://api.test',
         callers: { websites: 'none', apps: 'none', thirdParties: 'none' },
       })`;
const FAKE = '/auth-toolkit/src/app/fake/';
const FAKE_MARK = 'kestack-fake';
const TRANSPORTS = [
  '/rpc-toolkit/dist/rpc/transport/http/',
  '/rpc-toolkit/dist/rpc/transport/websocket/',
  '/rpc-toolkit/dist/rpc/transport/in-process/',
];

describe('what the Guard leaves out', () => {
  it('the fake, bundled the way an app imports it, really is in the bundle, with its mark', async () => {
    for (const code of [
      `import { fakeAccounts } from '@kestack/auth-toolkit/fake';
       import { Effect } from 'effect';
       export const layer = fakeAccounts({ choose: Effect.succeed(null) });`,
      `import { fakeGuard } from '@kestack/auth-toolkit/fake';
       export const guard = fakeGuard({ callers: { websites: 'none', apps: 'none', thirdParties: 'none' } });`,
      `import { signIn } from '@kestack/auth-toolkit/fake';
       export const fake = signIn();`,
    ]) {
      const bundled = await bundle(code);
      expect(bundled.has(FAKE)).toBe(true);
      expect(bundled.code).toContain(FAKE_MARK);
    }
  }, 60_000);

  it('the contract, on RPC and HttpApi targets: no HttpApiBuilder, no Transport, no AI', async () => {
    const { code, has } = await bundle(
      `import { Authz } from '@kestack/auth-toolkit';
       import { Rpc, RpcGroup } from 'effect/rpc';
       import { HttpApiEndpoint } from 'effect/http-api';
       const Can = Authz.Permissions({ Notes: { write: 'Change your notes' } });
       class AdminOnly extends Authz.Policy()('AdminOnly', { reason: 'Admins only' }) {}
       export const Group = RpcGroup.make(
         Rpc.make('Hello').pipe(Authz.public),
         Rpc.make('Write').pipe(Authz.thirdParty(Can.Notes.write), AdminOnly.check),
       );
       export const Hello = HttpApiEndpoint.get('hello', '/hello').pipe(Authz.ownApps);
       export const used = [Authz.User, Authz.Errors];`,
    );
    expect(code).toContain('@kestack/auth-toolkit/rpc/Auth');
    expect(code).toContain('@kestack/auth-toolkit/http-api/Auth');
    expect(has(HTTP_API_BUILDER)).toBe(false);
    expect(has(AI)).toBe(false);
    for (const transport of TRANSPORTS) expect(has(transport)).toBe(false);
  }, 60_000);

  it('a Browser, signing both protocols: no HttpApiBuilder, no Transport', async () => {
    const { code, has } = await bundle(
      `import { browser } from '@kestack/auth-toolkit/client/browser';
       export const layer = browser({ url: 'https://auth.test' });`,
    );
    expect(code).toContain('@kestack/auth-toolkit/rpc/Auth');
    expect(code).toContain('@kestack/auth-toolkit/http-api/Auth');
    expect(has(HTTP_API_BUILDER)).toBe(false);
    expect(has(FAKE)).toBe(false);
    expect(code).not.toContain(FAKE_MARK);
    for (const transport of TRANSPORTS) expect(has(transport)).toBe(false);
  }, 60_000);

  it('an RPC server: no HttpApiBuilder, no MCP', async () => {
    const { has } = await bundle(
      `import { Authz } from '@kestack/auth-toolkit';
       import { Guard } from '@kestack/auth-toolkit/server';
       import { serve } from '@kestack/auth-toolkit/server/rpc/http';
       import { Effect } from 'effect';
       import { Rpc, RpcGroup } from 'effect/rpc';
       const Api = RpcGroup.make(Rpc.make('Hello').pipe(Authz.ownApps));
       export default serve(${GUARD}, Api, Api.toLayer({ Hello: () => Effect.void }));`,
    );
    expect(has('/rpc-toolkit/dist/rpc/transport/http/')).toBe(true);
    expect(has('/rpc-toolkit/dist/rpc/transport/websocket/')).toBe(false);
    expect(has(HTTP_API_BUILDER)).toBe(false);
    expect(has(AI)).toBe(false);
    expect(has(FAKE)).toBe(false);
  }, 60_000);

  it('an HttpApi server: no RPC Transport, no MCP', async () => {
    const { has } = await bundle(
      `import { Authz } from '@kestack/auth-toolkit';
       import { Guard } from '@kestack/auth-toolkit/server';
       import { serve } from '@kestack/auth-toolkit/server/http-api';
       import { Effect } from 'effect';
       import { HttpApi, HttpApiBuilder, HttpApiEndpoint, HttpApiGroup } from 'effect/http-api';
       class Api extends HttpApi.make('api').add(
         HttpApiGroup.make('hello').add(HttpApiEndpoint.get('hello', '/hello')).pipe(Authz.ownApps),
       ) {}
       const Hello = HttpApiBuilder.group(Api, 'hello', (handlers) =>
         handlers.handle('hello', () => Effect.void),
       );
       export default serve(${GUARD}, Api, Hello);`,
    );
    expect(has(HTTP_API_BUILDER)).toBe(true);
    expect(has(AI)).toBe(false);
    expect(has(FAKE)).toBe(false);
    for (const transport of TRANSPORTS) expect(has(transport)).toBe(false);
  }, 60_000);
});
