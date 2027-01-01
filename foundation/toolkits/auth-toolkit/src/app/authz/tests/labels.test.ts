import { Effect, Layer, Schema } from 'effect';
import { HttpApiEndpoint, HttpApiGroup } from 'effect/http-api';
import { Tool } from 'effect/ai';
import { Rpc, RpcGroup } from 'effect/rpc';
import { describe, expect, it } from 'vitest';

import { fakeGuard } from '../../fake/index.js';
import type { Principal } from '../../guard/index.js';
import { serve } from '../../server/rpc/http/index.js';
import { ask } from '../../server/tests/ask.js';
import { Authz } from '../index.js';

const Can = Authz.Permissions({
  Todos: { read: 'See your todos', write: 'Add and change todos' },
});

class AdaOnly extends Authz.Policy<AdaOnly>()('AdaOnly', {
  reason: 'Ada only',
}) {}
class Never extends Authz.Policy<Never>()('Never', { reason: 'Never' }) {}

const person = (id: string): Principal => ({
  kind: 'session',
  user: { id, email: `${id}@example.com`, name: id },
  session: { id: `s-${id}`, expiresAt: new Date(0) },
  app: null,
});

const linear = (...scopes: string[]): Principal => ({
  kind: 'token',
  user: { id: 'ada', email: 'ada@example.com', name: 'Ada' },
  client: { id: 'https://linear.app/client.json' },
  scopes,
});

const Calls = RpcGroup.make(
  Rpc.make('Read').pipe(Authz.thirdParty(Can.Todos.read)),
  Rpc.make('Private'),
  Rpc.make('Purge').pipe(Authz.ownApps, AdaOnly.check),
).pipe(Authz.ownApps);

const Server = RpcGroup.make(Rpc.make('About').pipe(Authz.public)).merge(
  Calls.prefix('Todos.'),
);

const Handlers = Server.toLayer({
  About: () => Effect.void,
  'Todos.Read': () => Effect.void,
  'Todos.Private': () => Effect.void,
  'Todos.Purge': () => Effect.void,
});

const outcomes = async (
  as: Principal | null,
  thirdParties: typeof Can | 'none' = Can,
) => {
  const { layer } = AdaOnly;
  const answer = serve(
    fakeGuard({
      as,
      callers: { websites: 'none', apps: 'none', thirdParties },
    }),
    Server,
    Layer.merge(
      Handlers,
      layer(({ user }) => user.id === 'ada'),
    ),
  );
  return Object.fromEntries(
    await Promise.all(
      ['About', 'Todos.Read', 'Todos.Private', 'Todos.Purge'].map(
        async (tag) => [tag, await ask(answer, tag)] as const,
      ),
    ),
  );
};

describe('labels', () => {
  it('opens a public call to anyone, and nothing else to nobody', async () => {
    expect(await outcomes(null)).toEqual({
      About: 'ok',
      'Todos.Read': 'Unauthenticated',
      'Todos.Private': 'Unauthenticated',
      'Todos.Purge': 'Unauthenticated',
    });
  });

  it('opens every call to a signed-in person, and a policy narrows it', async () => {
    expect(await outcomes(person('ada'))).toEqual({
      About: 'ok',
      'Todos.Read': 'ok',
      'Todos.Private': 'ok',
      'Todos.Purge': 'ok',
    });
    expect(await outcomes(person('bob'))).toMatchObject({
      'Todos.Private': 'ok',
      'Todos.Purge': 'Forbidden: Ada only',
    });
  });

  it("opens to someone else's app only what is shared under a permission it has", async () => {
    expect(await outcomes(linear('todos:read'))).toEqual({
      About: 'ok',
      'Todos.Read': 'ok',
      'Todos.Private': "Forbidden: This call is not open to someone else's app",
      'Todos.Purge': "Forbidden: This call is not open to someone else's app",
    });
    expect(await outcomes(linear('todos:write'))).toMatchObject({
      'Todos.Read': 'Forbidden: Permission required: todos:read',
    });
  });

  it("closes a shared call when the Guard lets no one else's app in", async () => {
    expect(await outcomes(linear('todos:read'), 'none')).toMatchObject({
      'Todos.Read': 'Forbidden: Permission required: todos:read',
    });
  });

  it('runs every policy put on a call', async () => {
    const Group = RpcGroup.make(
      Rpc.make('Both').pipe(Authz.ownApps, AdaOnly.check, Never.check),
    );
    const with_ = (never: boolean) =>
      ask(
        serve(
          fakeGuard({
            as: person('ada'),
            callers: { websites: 'none', apps: 'none', thirdParties: 'none' },
          }),
          Group,
          Layer.mergeAll(
            Group.toLayer({ Both: () => Effect.void }),
            AdaOnly.layer(() => true),
            Never.layer(Effect.succeed(() => Effect.succeed(never))),
          ),
        ),
        'Both',
      );
    expect(await with_(true)).toBe('ok');
    expect(await with_(false)).toBe('Forbidden: Never');
  });

  it('takes one label a call, and none for a whole group to be public', () => {
    expect(() => Rpc.make('Twice').pipe(Authz.public, Authz.ownApps)).toThrow(
      /already has a label/,
    );
    expect(() =>
      HttpApiEndpoint.get('twice', '/twice').pipe(Authz.ownApps, Authz.public),
    ).toThrow(/already has a label/);
    expect(() =>
      // @ts-expect-error a group is never public
      RpcGroup.make(Rpc.make('One')).pipe(Authz.public),
    ).toThrow(/single call/);
  });

  it('puts a policy only on a call that finds out who calls', () => {
    expect(() => Rpc.make('None').pipe(AdaOnly.check)).toThrow(
      /label goes first/,
    );
    expect(() => Rpc.make('Open').pipe(Authz.public, AdaOnly.check)).toThrow(
      /label goes first/,
    );
    expect(() =>
      HttpApiGroup.make('mixed')
        .add(
          HttpApiEndpoint.get('open', '/open').pipe(Authz.public),
          HttpApiEndpoint.get('closed', '/closed').pipe(Authz.ownApps),
        )
        .pipe(AdaOnly.check),
    ).toThrow(/label goes first/);
  });

  it('shares an MCP tool, once', () => {
    const tool = Authz.thirdParty(Can.Todos.read)(
      Tool.make('Read', { success: Schema.String }),
    );
    expect(tool.name).toBe('Read');
    expect(() => Authz.thirdParty(Can.Todos.write)(tool)).toThrow(
      /already has a label/,
    );
  });
});

describe('what does not compile', () => {
  const guard = fakeGuard({
    callers: { websites: 'none', apps: 'none', thirdParties: 'none' },
  });

  it('a server with a call that has no label', () => {
    const Bare = RpcGroup.make(
      Rpc.make('Bare'),
      Rpc.make('Fine').pipe(Authz.ownApps),
    );
    const handlers = Bare.toLayer({
      Bare: () => Effect.void,
      Fine: () => Effect.void,
    });
    // @ts-expect-error "Bare" needs a label
    expect(() => serve(guard, Bare, handlers)).toThrow(/"Bare" has no label/);
  });

  it('a server without the layer of a policy', () => {
    const Ruled = RpcGroup.make(
      Rpc.make('Ruled').pipe(Authz.ownApps, AdaOnly.check),
    );
    const handlers = Ruled.toLayer({ Ruled: () => Effect.void });
    // @ts-expect-error AdaOnly has no layer
    serve(guard, Ruled, handlers);
  });

  it('a permission the Guard does not list stops the server', () => {
    const Other = Authz.Permissions({ Notes: { read: 'See your notes' } });
    const Notes = RpcGroup.make(
      Rpc.make('Notes').pipe(Authz.thirdParty(Other.Notes.read)),
    );
    expect(() =>
      serve(
        fakeGuard({
          callers: { websites: 'none', apps: 'none', thirdParties: Can },
        }),
        Notes,
        Notes.toLayer({ Notes: () => Effect.void }),
      ),
    ).toThrow(/"notes:read", which the Guard's thirdParties does not list/);
  });
});

describe('Authz.Permissions', () => {
  it('names each permission by its area', () => {
    expect(Can.Todos.read).toEqual({
      name: 'todos:read',
      words: 'See your todos',
    });
  });

  it('refuses a name a token cannot hold, and two of the same', () => {
    expect(() => Authz.Permissions({ 'My todos': { read: 'x' } })).toThrow(
      /letters/,
    );
    expect(() =>
      Authz.Permissions({ Todos: { read: 'x' }, todos: { read: 'y' } }),
    ).toThrow(/declared twice/);
  });

  it('refuses what the Auth Worker would not show a person', () => {
    for (const words of ['', '  ', 'x'.repeat(201)])
      expect(() => Authz.Permissions({ Todos: { read: words } })).toThrow(
        /words/,
      );
    expect(() =>
      Authz.Permissions({ Todos: { ['r'.repeat(100)]: 'See your todos' } }),
    ).toThrow(/too long/);
    expect(() =>
      Authz.Permissions({
        Todos: Object.fromEntries(
          Array.from({ length: 101 }, (_, index) => [`r${index}`, 'See it']),
        ),
      }),
    ).toThrow(/100/);
  });
});
