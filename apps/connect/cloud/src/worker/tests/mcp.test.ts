import { Effect } from 'effect';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { BOT, mayCall, pluginCaller } from '@kestack/connect-protocol/forward';
import type { PluginEntry } from '@kestack/connect-protocol/hub';
import { credentialCaller } from '../door/index.js';
import { cloudTable } from '../index.js';
import { fakeComputer, type Heard } from './computer.js';
import {
  answering,
  as,
  OFFICIAL,
  cloudAs,
  driver,
  now,
  reportOf,
  setNow,
  setUp,
  signIn,
  type User,
} from './world.js';

beforeAll(setUp);

const heard: Array<Heard> = [];
const closing: Array<() => Promise<void>> = [];

afterEach(async () => {
  setNow(Date.now());
  heard.length = 0;
  answering.clear();
  await Promise.all(closing.splice(0).map((close) => close()));
});

const TODOS = 'https://todos-plugin.kishore.test/mcp';
const NOTES = 'https://notes-plugin.kishore.test/mcp';
const ALL = 'https://connect.kishore.test/mcp';
const BOT_MCP = 'https://bot-plugin.kishore.test/mcp';
const MCPS = 'https://connect.kishore.test/mcps';
const NOTES_SOURCE = 'github.com/ada/plugins#notes';
const BOT_SOURCE = {
  _tag: 'GitHub',
  owner: 'pkishorez',
  repo: 'monorepo',
  plugin: BOT,
} as const;

const computer = async (
  user: User,
  id: string,
  plugins: ReadonlyArray<'todos' | 'notes'>,
  name = id,
  reported: Omit<NonNullable<Parameters<typeof reportOf>[1]>, 'name'> = {},
) => {
  const fake = await fakeComputer(id, plugins, heard, () => now);
  answering.set(`${id}.tunnel.test`, fake.answer);
  closing.push(fake.close);
  return as(user, (m) =>
    m.Report(
      reportOf(id, {
        ...reported,
        name,
        ready: [...plugins, ...(reported.ready ?? [])],
      }),
    ),
  );
};

const tokenOf = async (user: User) =>
  (await as(user, (m) => m.CreateToken({ name: 'Claude' }))).token;

let ids = 0;

const rpc = (
  url: string,
  bearer: string | null,
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
) =>
  cloudAs(null)(
    new Request(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': '2025-06-18',
        ...(bearer === null ? {} : { authorization: `Bearer ${bearer}` }),
        ...headers,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++ids, ...body }),
    }),
  );

interface Tool {
  readonly name: string;
  readonly inputSchema: {
    readonly properties?: Record<
      string,
      { readonly enum?: ReadonlyArray<string> }
    >;
    readonly required?: ReadonlyArray<string>;
  };
}

const toolsAt = async (url: string, bearer: string) => {
  const reply = (await (
    await rpc(url, bearer, { method: 'tools/list' })
  ).json()) as {
    result: { tools: ReadonlyArray<Tool> };
  };
  return reply.result.tools;
};

const call = async (
  url: string,
  bearer: string,
  name: string,
  args: Record<string, unknown>,
) =>
  (await (
    await rpc(url, bearer, {
      method: 'tools/call',
      params: { name, arguments: args },
    })
  ).json()) as {
    result: {
      isError?: boolean;
      structuredContent?: unknown;
      content: ReadonlyArray<{ text: string }>;
    };
  };

const sha256 = async (text: string) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)),
    ),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('');

const stored = (id: string) =>
  Effect.runPromise(
    cloudTable.tokens
      .get({ id })
      .pipe(
        Effect.provide(
          SQLite.bind(cloudTable, { database: driver, mode: 'persistent' })
            .layer,
        ),
      ),
  );

describe('MCP tokens', () => {
  it('are created, listed and revoked from the Hub, shown once, and kept only as a hash', async () => {
    const ada = signIn('ada');
    const created = await as(ada, (m) => m.CreateToken({ name: '  Claude  ' }));
    expect(created.name).toBe('Claude');
    expect(created.token).toMatch(/^kc_mcp_[a-f0-9]{16}_[A-Za-z0-9_-]{43}$/);
    const listed = await as(ada, (m) => m.TokenList());
    expect(listed).toEqual([
      { id: created.id, name: 'Claude', createdAt: created.createdAt },
    ]);
    const kept = await stored(created.id);
    expect(kept!.value.hash).toBe(await sha256(created.token));
    expect(JSON.stringify(kept)).not.toContain(created.token);
    expect(JSON.stringify(kept)).not.toContain(created.token.slice(-43));
    const bob = signIn('bob');
    await as(bob, (m) => m.RevokeToken({ id: created.id }));
    expect(await as(ada, (m) => m.TokenList())).toHaveLength(1);
    await as(ada, (m) => m.RevokeToken({ id: created.id }));
    expect(await as(ada, (m) => m.TokenList())).toEqual([]);
  });

  it('refuses MCP without a token, with a wrong one, and with a revoked one', async () => {
    const ada = signIn('ada');
    await computer(ada, 'r1', ['todos']);
    const created = await as(ada, (m) => m.CreateToken({ name: 'Claude' }));
    for (const url of [TODOS, ALL]) {
      const none = await rpc(url, null, { method: 'tools/list' });
      expect(none.status).toBe(401);
      expect(none.headers.get('www-authenticate')).toContain('Bearer');
      expect(
        (
          await rpc(
            url,
            `${created.token.slice(0, -1)}${created.token.endsWith('A') ? 'B' : 'A'}`,
            {
              method: 'tools/list',
            },
          )
        ).status,
      ).toBe(401);
      expect(
        (await rpc(url, created.token, { method: 'tools/list' })).status,
      ).toBe(200);
    }
    await as(ada, (m) => m.RevokeToken({ id: created.id }));
    expect(
      (await rpc(TODOS, created.token, { method: 'tools/list' })).status,
    ).toBe(401);
    expect(
      (
        await cloudAs(null)(
          new Request(MCPS, {
            headers: { authorization: `Bearer ${created.token}` },
          }),
        )
      ).status,
    ).toBe(401);
  });

  it('refuses a web page: any Origin but the Hub, and sends no CORS headers', async () => {
    const ada = signIn('ada');
    await computer(ada, 'o1', ['todos']);
    const token = await tokenOf(ada);
    for (const origin of [
      'https://evil.test',
      'https://todos-plugin.kishore.test',
      'https://notes-plugin.kishore.test',
      'http://localhost:5173',
    ]) {
      for (const url of [TODOS, ALL]) {
        const refused = await rpc(
          url,
          token,
          { method: 'tools/list' },
          { origin },
        );
        expect(refused.status).toBe(403);
        expect(await refused.json()).toMatchObject({ error: 'BrowserRefused' });
      }
    }
    const hub = await rpc(
      TODOS,
      token,
      { method: 'tools/list' },
      { origin: 'https://connect.kishore.test' },
    );
    expect(hub.status).toBe(200);
    expect(hub.headers.get('access-control-allow-origin')).toBeNull();
    expect(heard.map(({ method }) => method)).toEqual(['POST']);
  });
});

describe("a Plugin's MCP", () => {
  it('answers initialize with what its Computer says of itself, in one sessionless POST, and keeps no session of its own', async () => {
    const ada = signIn('ada');
    await computer(ada, 'i1', ['todos']);
    const token = await tokenOf(ada);
    const started = await rpc(TODOS, token, {
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'claude', version: '1' },
      },
    });
    expect(started.headers.get('mcp-session-id')).toBeNull();
    expect(await started.json()).toMatchObject({
      result: {
        protocolVersion: '2025-06-18',
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'todos' },
        instructions: 'todos kept on each Computer.',
      },
    });
    expect(heard).toMatchObject([
      { method: 'POST', body: { method: 'server/discover' } },
    ]);
    expect(
      (
        await rpc(TODOS, token, {
          method: 'notifications/initialized',
          id: undefined,
        })
      ).status,
    ).toBe(202);
    expect(
      await (await rpc(TODOS, token, { method: 'ping' })).json(),
    ).toMatchObject({
      result: {},
    });
    const got = await cloudAs(null)(
      new Request(TODOS, { headers: { authorization: `Bearer ${token}` } }),
    );
    expect(got.status).toBe(405);
  });

  it('lists its tools with a computer argument, required with many, optional with one, and a computers tool', async () => {
    const ada = signIn('ada');
    await computer(ada, 'l1', ['todos'], 'Desk');
    const token = await tokenOf(ada);
    const one = await toolsAt(TODOS, token);
    expect(one.map(({ name }) => name)).toEqual([
      'add_todo',
      'list_todos',
      'computers',
    ]);
    const added = one[0]!;
    expect(added.inputSchema.properties!['computer']!.enum).toEqual(['l1']);
    expect(added.inputSchema.required).toEqual(['text']);
    expect(one[1]!.inputSchema.required).toBeUndefined();
    await computer(ada, 'l2', ['todos'], 'Laptop');
    const many = await toolsAt(TODOS, token);
    expect(many[0]!.inputSchema.properties!['computer']!.enum).toEqual([
      'l1',
      'l2',
    ]);
    expect(many[0]!.inputSchema.required).toEqual(['text', 'computer']);
    expect(many[1]!.inputSchema.required).toEqual(['computer']);
    const listed = await call(TODOS, token, 'computers', {});
    expect(listed.result.structuredContent).toEqual({
      computers: [
        { id: 'l1', name: 'Desk', online: true },
        { id: 'l2', name: 'Laptop', online: true },
      ],
    });
  });

  it('strips computer from a call and forwards it, signed, to that Computer only', async () => {
    const ada = signIn('ada');
    await computer(ada, 'c1', ['todos']);
    await computer(ada, 'c2', ['todos']);
    const token = await tokenOf(ada);
    const added = await call(TODOS, token, 'add_todo', {
      text: 'milk',
      computer: 'c2',
    });
    expect(added.result).toMatchObject({
      isError: false,
      structuredContent: { text: 'milk', at: 'c2' },
    });
    const sent = heard.find(
      (each) =>
        (each.body as { method?: string } | null)?.method === 'tools/call',
    );
    expect(sent).toMatchObject({
      computer: 'c2',
      plugin: 'todos',
      body: { params: { name: 'add_todo', arguments: { text: 'milk' } } },
    });
    expect(heard.every(({ computer: at }) => at === 'c2')).toBe(true);
    expect(heard).toHaveLength(1);
    expect(
      (await call(TODOS, token, 'list_todos', { computer: 'c1' })).result
        .structuredContent,
    ).toEqual({ items: [] });
    expect(
      (await call(TODOS, token, 'list_todos', { computer: 'c2' })).result
        .structuredContent,
    ).toEqual({ items: [{ text: 'milk', at: 'c2' }] });
  });

  it('says clearly, as a tool error, when the Computer is unknown, offline or not named', async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await computer(bob, 'bobs', ['todos']);
    await computer(ada, 'x1', ['todos']);
    await computer(ada, 'x2', ['todos']);
    const token = await tokenOf(ada);
    const unnamed = await call(TODOS, token, 'list_todos', {});
    expect(unnamed.result.isError).toBe(true);
    expect(unnamed.result.content[0]!.text).toContain('more than one online');
    const unknown = await call(TODOS, token, 'list_todos', {
      computer: 'bobs',
    });
    expect(unknown.result.isError).toBe(true);
    expect(unknown.result.content[0]!.text).toContain(
      'not one of your Computers',
    );
    await as(ada, (m) =>
      m.Report({ ...reportOf('x1', { ready: ['todos'] }), url: null }),
    );
    heard.length = 0;
    const defaulted = await call(TODOS, token, 'list_todos', {});
    expect(defaulted.result).toMatchObject({
      isError: false,
      structuredContent: { items: [] },
    });
    expect(heard.some(({ computer: at }) => at === 'x1')).toBe(false);
    const offline = await call(TODOS, token, 'list_todos', { computer: 'x1' });
    expect(offline.result.isError).toBe(true);
    expect(offline.result.content[0]!.text).toBe('laptop is offline.');
  });

  it('reads a tools/list sent as server-sent events, and passes a streamed call through, each in one self-contained POST', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('s1', { ready: ['todos'] })));
    const token = await tokenOf(ada);
    const seen: Array<string> = [];
    const sse = (text: string) =>
      new Response(text, { headers: { 'content-type': 'text/event-stream' } });
    answering.set('s1.tunnel.test', async (request) => {
      const body = (await request.json()) as {
        id: number;
        method: string;
        params: { _meta: Record<string, unknown> };
      };
      seen.push(
        [
          request.method,
          body.method,
          request.headers.get('mcp-protocol-version'),
          request.headers.get('mcp-method'),
          request.headers.get('mcp-name'),
          request.headers.get('mcp-session-id'),
          body.params._meta['io.modelcontextprotocol/protocolVersion'],
        ].join(' '),
      );
      if (body.method === 'tools/list')
        return sse(
          `data: {"jsonrpc":"2.0","method":"notifications/message","params":{}}\n\ndata: {"jsonrpc":"2.0","id":${body.id},"result":{"tools":[{"name":"ask","inputSchema":{"type":"object"}}]}}\n\n`,
        );
      return sse(
        `data: {"jsonrpc":"2.0","method":"notifications/progress","params":{}}\n\ndata: {"jsonrpc":"2.0","id":${body.id},"result":{"content":[]}}\n\n`,
      );
    });
    const tools = await toolsAt(TODOS, token);
    expect(tools.map(({ name }) => name)).toEqual(['ask', 'computers']);
    expect(tools[0]!.inputSchema.properties!['computer']!.enum).toEqual(['s1']);
    const streamed = await rpc(TODOS, token, {
      method: 'tools/call',
      params: { name: 'ask', arguments: {} },
    });
    expect(streamed.headers.get('content-type')).toBe('text/event-stream');
    expect(streamed.headers.get('mcp-session-id')).toBeNull();
    expect(await streamed.text()).toContain('notifications/progress');
    expect(seen).toEqual([
      'POST tools/list 2026-07-28 tools/list   2026-07-28',
      'POST tools/call 2026-07-28 tools/call ask  2026-07-28',
    ]);
  });

  it('lists only the computers tool when no Computer that runs it is online', async () => {
    const ada = signIn('ada');
    await computer(ada, 'z1', ['todos']);
    const token = await tokenOf(ada);
    setNow(Date.now() + 60_000);
    expect((await toolsAt(TODOS, token)).map(({ name }) => name)).toEqual([
      'computers',
    ]);
  });
});

describe('the one MCP for every Plugin', () => {
  it('lists every Plugin’s tools as <plugin>__<tool>, each with computer, and routes each call', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.AddPlugin({ source: NOTES_SOURCE }));
    await as(ada, (m) =>
      m.AddPlugin({ source: 'github.com/ada/plugins#video' }),
    );
    await computer(ada, 'u1', ['todos', 'notes']);
    await computer(ada, 'u2', ['todos']);
    await as(ada, (m) => m.TurnOff({ id: 'u2', plugin: 'notes' }));
    await as(ada, (m) => m.TurnOff({ id: 'u2', plugin: 'video' }));
    await as(ada, (m) => m.TurnOff({ id: 'u1', plugin: 'video' }));
    const token = await tokenOf(ada);
    const tools = await toolsAt(ALL, token);
    expect(tools.map(({ name }) => name).sort()).toEqual([
      'computers',
      'notes__add_note',
      'notes__list_notes',
      'todos__add_todo',
      'todos__list_todos',
    ]);
    const note = tools.find(({ name }) => name === 'notes__add_note')!;
    expect(note.inputSchema.properties!['computer']!.enum).toEqual(['u1']);
    expect(note.inputSchema.required).toEqual(['text']);
    const todo = tools.find(({ name }) => name === 'todos__add_todo')!;
    expect(todo.inputSchema.required).toEqual(['text', 'computer']);
    heard.length = 0;
    const added = await call(ALL, token, 'notes__add_note', { text: 'hi' });
    expect(added.result.structuredContent).toEqual({ text: 'hi', at: 'u1' });
    expect(
      heard.find(
        (each) =>
          (each.body as { method?: string } | null)?.method === 'tools/call',
      ),
    ).toMatchObject({
      computer: 'u1',
      plugin: 'notes',
      body: { params: { name: 'add_note', arguments: { text: 'hi' } } },
    });
    expect(
      (await call(ALL, token, 'todos__add_todo', { text: 'a', computer: 'u2' }))
        .result.structuredContent,
    ).toEqual({ text: 'a', at: 'u2' });
    const unknown = (await (
      await rpc(ALL, token, {
        method: 'tools/call',
        params: { name: 'music__play', arguments: {} },
      })
    ).json()) as { error: { code: number } };
    expect(unknown.error.code).toBe(-32602);
    const nowhere = await call(ALL, token, 'video__play', {});
    expect(nowhere.result.content[0]!.text).toBe(
      'No Computer running video is online.',
    );
    const listed = await call(ALL, token, 'computers', {});
    expect(listed.result.structuredContent).toEqual({
      computers: [
        { id: 'u1', name: 'u1', online: true, apps: ['todos', 'notes'] },
        { id: 'u2', name: 'u2', online: true, apps: ['todos'] },
      ],
    });
  });

  it('answers initialize itself', async () => {
    const ada = signIn('ada');
    const token = await tokenOf(ada);
    const started = await rpc(ALL, token, {
      method: 'initialize',
      params: {
        protocolVersion: '2099-01-01',
        capabilities: {},
        clientInfo: { name: 'claude', version: '1' },
      },
    });
    expect(await started.json()).toMatchObject({
      result: {
        protocolVersion: '2025-11-25',
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'connect' },
      },
    });
  });

  it('titles each Plugin on /mcps as its newest Computer reported it, and by its name only when none did', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.AddPlugin({ source: NOTES_SOURCE }));
    await computer(ada, 't1', ['todos'], 't1', {
      versions: { todos: '1.0.0' },
      titles: { todos: 'Old to-dos' },
    });
    await computer(ada, 't2', ['todos'], 't2', {
      versions: { todos: '1.1.0' },
      titles: { todos: 'To-dos' },
    });
    const token = await tokenOf(ada);
    const listed = await cloudAs(null)(
      new Request(MCPS, { headers: { authorization: `Bearer ${token}` } }),
    );
    expect(await listed.json()).toEqual([
      { plugin: 'todos', title: 'To-dos', mcp: TODOS },
      { plugin: 'notes', title: 'Notes', mcp: NOTES },
    ]);
  });

  it('lists the MCP of each Plugin on /mcps', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.AddPlugin({ source: NOTES_SOURCE }));
    const token = await tokenOf(ada);
    const listed = await cloudAs(null)(
      new Request(MCPS, { headers: { authorization: `Bearer ${token}` } }),
    );
    expect(await listed.json()).toEqual([
      { plugin: 'todos', title: 'Todos', mcp: TODOS },
      { plugin: 'notes', title: 'Notes', mcp: NOTES },
    ]);
  });
});

describe('a Plugin calling MCP with its Credential', () => {
  const credentialOf = async (user: User, id: string, plugin: string) =>
    (await computer(user, id, ['todos', 'notes'])).plugins.find(
      (each) => each.plugin === plugin,
    )!.credential;

  it('reaches its own Plugin’s MCP, and only that one', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.AddPlugin({ source: NOTES_SOURCE }));
    const todos = await credentialOf(ada, 'p1', 'todos');
    expect((await toolsAt(TODOS, todos)).map(({ name }) => name)).toEqual([
      'add_todo',
      'list_todos',
      'computers',
    ]);
    const other = await rpc(NOTES, todos, { method: 'tools/list' });
    expect(other.status).toBe(403);
    expect(await other.json()).toMatchObject({ error: 'NotAllowed' });
    expect((await toolsAt(ALL, todos)).map(({ name }) => name).sort()).toEqual([
      'computers',
      'todos__add_todo',
      'todos__list_todos',
    ]);
    const refused = (await (
      await rpc(ALL, todos, {
        method: 'tools/call',
        params: { name: 'notes__list_notes', arguments: {} },
      })
    ).json()) as { error: { code: number } };
    expect(refused.error.code).toBe(-32602);
    const links = await cloudAs(null)(
      new Request(MCPS, { headers: { authorization: `Bearer ${todos}` } }),
    );
    expect(await links.json()).toEqual([
      { plugin: 'todos', title: 'Todos', mcp: TODOS },
    ]);
  });

  it('is refused once its Computer Key no longer signs it, or its time is past', async () => {
    const ada = signIn('ada');
    const todos = await credentialOf(ada, 'p2', 'todos');
    await as(ada, (m) =>
      m.Report({ ...reportOf('p2', { ready: ['todos'] }), key: 'rotated' }),
    );
    expect((await rpc(TODOS, todos, { method: 'tools/list' })).status).toBe(
      401,
    );
    const fresh = await credentialOf(ada, 'p3', 'todos');
    setNow(Date.now() + 11 * 60_000);
    expect((await rpc(TODOS, fresh, { method: 'tools/list' })).status).toBe(
      401,
    );
  });

  it('calls every Plugin’s MCP as the official bot reporting reach all, and only as that', async () => {
    OFFICIAL.set(BOT, BOT_SOURCE);
    try {
      const ada = signIn('ada');
      await as(ada, (m) => m.AddPlugin({ source: NOTES_SOURCE }));
      const botOf = async (id: string, reach: ReadonlyArray<string>) =>
        (
          await computer(ada, id, ['todos', 'notes'], id, {
            ready: [BOT],
            reach,
          })
        ).plugins.find(({ plugin }) => plugin === BOT)!.credential;
      const bot = await botOf('b1', [BOT]);
      expect((await toolsAt(NOTES, bot)).map(({ name }) => name)).toEqual([
        'add_note',
        'list_notes',
        'computers',
      ]);
      expect(
        (await call(NOTES, bot, 'add_note', { text: 'hi', computer: 'b1' }))
          .result.structuredContent,
      ).toEqual({ text: 'hi', at: 'b1' });
      const unreaching = await botOf('b2', []);
      expect(
        (await rpc(NOTES, unreaching, { method: 'tools/list' })).status,
      ).toBe(403);
    } finally {
      OFFICIAL.delete(BOT);
    }
    const bob = signIn('bob');
    await as(bob, (m) => m.AddPlugin({ source: NOTES_SOURCE }));
    await as(bob, (m) => m.AddPlugin({ source: 'github.com/bob/plugins#bot' }));
    const own = (
      await computer(bob, 'b3', ['todos', 'notes'], 'b3', {
        ready: [BOT],
        reach: [BOT],
      })
    ).plugins.find(({ plugin }) => plugin === BOT)!.credential;
    expect((await rpc(NOTES, own, { method: 'tools/list' })).status).toBe(403);
    expect((await rpc(BOT_MCP, own, { method: 'tools/list' })).status).toBe(
      200,
    );
  });

  it('is the Bot only for the official bot with reach all, which may call every Plugin’s MCP', () => {
    const entry = (name: string, official: boolean): PluginEntry => ({
      name,
      official,
      off: [],
      source: {
        _tag: 'GitHub',
        owner: 'pkishorez',
        repo: 'monorepo',
        plugin: name,
      },
    });
    const bot = credentialCaller(entry(BOT, true), 'all');
    expect(bot).toEqual({ _tag: 'Bot' });
    expect(mayCall(bot, { plugin: 'todos', door: 'mcp' })).toBe(true);
    expect(mayCall(bot, { plugin: 'todos', door: 'rpc' })).toBe(false);
    expect(credentialCaller(entry(BOT, false), 'all')).toEqual({
      _tag: 'Plugin',
      name: BOT,
    });
    expect(credentialCaller(entry('notes', true), 'all')).toEqual(
      pluginCaller({ name: 'notes', official: true, reach: 'all' }),
    );
    expect(credentialCaller(entry(BOT, true), undefined)).toEqual({
      _tag: 'Plugin',
      name: BOT,
    });
  });
});
