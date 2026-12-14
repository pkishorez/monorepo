import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  BOT,
  CHAT_CREDENTIAL_MAX_AGE,
  isOfficial,
  signChatCredential,
} from '@kestack/connect-cloud-contract/forward';
import type { PluginEntry } from '@kestack/connect-cloud-contract/hub';
import type { PluginSource } from '@kestack/connect-plugin-contract/shared';
import { credentialCaller } from '../index.js';
import { withRisk } from '../tools.js';
import { fakeComputer, type Heard } from './computer.js';
import {
  answering,
  as,
  cloudAs,
  now,
  official,
  reportOf,
  runningAll,
  setNow,
  setUp,
  signInWithTodos,
  type User,
} from '../../testing.js';

beforeAll(setUp);

const heard: Array<Heard> = [];
const closing: Array<() => Promise<void>> = [];

afterEach(async () => {
  setNow(Date.now());
  heard.length = 0;
  answering.clear();
  await Promise.all(closing.splice(0).map((close) => close()));
});

const ALL = 'https://connect.kishore.test/mcp';
const NOTES_SOURCE = 'github.com/ada/plugins#notes';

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
  return runningAll(user, (m) =>
    m.Report(
      reportOf(id, {
        ...reported,
        name,
        ready: [...plugins, BOT, ...(reported.ready ?? [])],
        reach: [BOT],
      }),
    ),
  );
};

const signInWithBot = async (name: string) => {
  const user = await signInWithTodos(name);
  await official(user, BOT);
  return user;
};

const credentialOf = (
  answered: Awaited<ReturnType<typeof computer>>,
  plugin: string = BOT,
) => answered.plugins.find((each) => each.plugin === plugin)!.credential;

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
  readonly _meta?: Readonly<Record<string, unknown>>;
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

describe('who may ask the one MCP', () => {
  it('refuses a call without a Credential, or with a wrong one', async () => {
    const ada = await signInWithBot('ada');
    const bot = credentialOf(await computer(ada, 'r1', ['todos']));
    const none = await rpc(ALL, null, { method: 'tools/list' });
    expect(none.status).toBe(401);
    expect(none.headers.get('www-authenticate')).toContain('Bearer');
    for (const wrong of [`${bot.slice(0, -2)}xx`, 'kc_mcp_0123456789abcdef_x'])
      expect((await rpc(ALL, wrong, { method: 'tools/list' })).status).toBe(
        401,
      );
    expect((await rpc(ALL, bot, { method: 'tools/list' })).status).toBe(200);
  });

  it('serves the one MCP only at /mcp, never under a Plugin', async () => {
    const ada = await signInWithBot('ada');
    const bot = credentialOf(await computer(ada, 'r2', ['todos']));
    for (const path of ['/p/todos/mcp', '/p/todos/c/r2/mcp']) {
      const own = await rpc(`https://connect.kishore.test${path}`, bot, {
        method: 'tools/list',
      });
      expect(own.status).not.toBe(200);
    }
    expect(heard).toEqual([]);
  });

  it('refuses a web page: any Origin, and sends no CORS headers', async () => {
    const ada = await signInWithBot('ada');
    const bot = credentialOf(await computer(ada, 'o1', ['todos']));
    for (const origin of [
      'https://evil.test',
      'https://connect.kishore.test',
      'http://localhost:5173',
    ]) {
      const refused = await rpc(ALL, bot, { method: 'tools/list' }, { origin });
      expect(refused.status).toBe(403);
      expect(refused.headers.get('access-control-allow-origin')).toBeNull();
      expect(await refused.json()).toMatchObject({ error: 'BrowserRefused' });
    }
    expect(heard).toEqual([]);
  });
});

const TODOS_APP = [{ name: 'todos', title: 'Todos' }];

describe('calling an app on a Computer', () => {
  it('lists its tools with a computer argument, required with many, optional with one, and a computers tool', async () => {
    const ada = await signInWithBot('ada');
    const token = credentialOf(await computer(ada, 'l1', ['todos'], 'Desk'));
    const one = await toolsAt(ALL, token);
    expect(one.map(({ name }) => name)).toEqual([
      'todos__add_todo',
      'todos__list_todos',
      'computers',
    ]);
    const added = one[0]!;
    expect(added.inputSchema.properties!['computer']!.enum).toEqual(['l1']);
    expect(added.inputSchema.required).toEqual(['text']);
    expect(one[1]!.inputSchema.required).toBeUndefined();
    expect(one.map((tool) => tool._meta?.['connect/risk'])).toEqual([
      'safe',
      'safe',
      'safe',
    ]);
    await computer(ada, 'l2', ['todos'], 'Laptop');
    const many = await toolsAt(ALL, token);
    expect(many[0]!.inputSchema.properties!['computer']!.enum).toEqual([
      'l1',
      'l2',
    ]);
    expect(many[0]!.inputSchema.required).toEqual(['text', 'computer']);
    expect(many[1]!.inputSchema.required).toEqual(['computer']);
    const listed = await call(ALL, token, 'computers', {});
    expect(listed.result.structuredContent).toEqual({
      computers: [
        { id: 'l1', name: 'Desk', online: true, apps: TODOS_APP },
        { id: 'l2', name: 'Laptop', online: true, apps: TODOS_APP },
      ],
    });
  });

  it('strips computer from a call and forwards it, signed, to that Computer only', async () => {
    const ada = await signInWithBot('ada');
    await computer(ada, 'c1', ['todos']);
    const token = credentialOf(await computer(ada, 'c2', ['todos']));
    const added = await call(ALL, token, 'todos__add_todo', {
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
      (await call(ALL, token, 'todos__list_todos', { computer: 'c1' })).result
        .structuredContent,
    ).toEqual({ items: [] });
    expect(
      (await call(ALL, token, 'todos__list_todos', { computer: 'c2' })).result
        .structuredContent,
    ).toEqual({ items: [{ text: 'milk', at: 'c2' }] });
  });

  it('says clearly, as a tool error, when the Computer is unknown, offline or not named', async () => {
    const ada = await signInWithBot('ada');
    const bob = await signInWithTodos('bob');
    await computer(bob, 'bobs', ['todos']);
    await computer(ada, 'x1', ['todos']);
    const token = credentialOf(await computer(ada, 'x2', ['todos']));
    const unnamed = await call(ALL, token, 'todos__list_todos', {});
    expect(unnamed.result.isError).toBe(true);
    expect(unnamed.result.content[0]!.text).toContain('more than one online');
    const unknown = await call(ALL, token, 'todos__list_todos', {
      computer: 'bobs',
    });
    expect(unknown.result.isError).toBe(true);
    expect(unknown.result.content[0]!.text).toContain(
      'not one of your Computers',
    );
    await runningAll(ada, (m) =>
      m.Report({ ...reportOf('x1', { ready: ['todos'] }), url: null }),
    );
    heard.length = 0;
    const defaulted = await call(ALL, token, 'todos__list_todos', {});
    expect(defaulted.result).toMatchObject({
      isError: false,
      structuredContent: { items: [] },
    });
    expect(heard.some(({ computer: at }) => at === 'x1')).toBe(false);
    const offline = await call(ALL, token, 'todos__list_todos', {
      computer: 'x1',
    });
    expect(offline.result.isError).toBe(true);
    expect(offline.result.content[0]!.text).toBe('laptop is offline.');
  });

  it('reads a tools/list sent as server-sent events, and passes a streamed call through, each in one self-contained POST', async () => {
    const ada = await signInWithBot('ada');
    const token = credentialOf(
      await runningAll(ada, (m) =>
        m.Report(reportOf('s1', { ready: ['todos', BOT], reach: [BOT] })),
      ),
    );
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
    const tools = await toolsAt(ALL, token);
    expect(tools.map(({ name }) => name)).toEqual(['todos__ask', 'computers']);
    expect(tools[0]!.inputSchema.properties!['computer']!.enum).toEqual(['s1']);
    const streamed = await rpc(ALL, token, {
      method: 'tools/call',
      params: { name: 'todos__ask', arguments: {} },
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
    const ada = await signInWithBot('ada');
    const token = credentialOf(await computer(ada, 'z1', ['todos']));
    await runningAll(ada, (m) => m.Report({ ...reportOf('z1'), url: null }));
    expect((await toolsAt(ALL, token)).map(({ name }) => name)).toEqual([
      'computers',
    ]);
  });

  it('lists tools from the next Computer when the newest does not answer', async () => {
    const ada = await signInWithBot('ada');
    await computer(ada, 'q1', ['todos'], 'q1', {
      versions: { todos: '2.0.0' },
    });
    const token = credentialOf(
      await computer(ada, 'q2', ['todos'], 'q2', {
        versions: { todos: '1.0.0' },
      }),
    );
    answering.set('q1.tunnel.test', () => Promise.reject(new Error('asleep')));
    expect((await toolsAt(ALL, token)).map(({ name }) => name)).toContain(
      'todos__list_todos',
    );
  });
});

describe('the one MCP for every Plugin', () => {
  it('lists every Plugin’s tools as <plugin>__<tool>, each with computer, and routes each call', async () => {
    const ada = await signInWithBot('ada');
    await as(ada, (m) => m.AddPlugin({ source: NOTES_SOURCE, computer: null }));
    await as(ada, (m) =>
      m.AddPlugin({ source: 'github.com/ada/plugins#video', computer: null }),
    );
    await computer(ada, 'u1', ['todos', 'notes']);
    const token = credentialOf(await computer(ada, 'u2', ['todos']));
    await runningAll(ada, (m) =>
      m.Report({ ...reportOf('u3', { name: 'u3' }), url: null }),
    );
    for (const plugin of ['todos', 'notes', BOT])
      await as(ada, (m) => m.TurnOff({ id: 'u3', plugin }));
    await as(ada, (m) => m.TurnOff({ id: 'u2', plugin: 'notes' }));
    await as(ada, (m) => m.TurnOff({ id: 'u2', plugin: 'video' }));
    await as(ada, (m) => m.TurnOff({ id: 'u1', plugin: 'video' }));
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
        {
          id: 'u1',
          name: 'u1',
          online: true,
          apps: [{ name: 'notes', title: 'Notes' }, ...TODOS_APP],
        },
        { id: 'u2', name: 'u2', online: true, apps: TODOS_APP },
        {
          id: 'u3',
          name: 'u3',
          online: false,
          apps: [{ name: 'video', title: 'Video' }],
        },
      ],
    });
  });

  it('answers initialize itself', async () => {
    const ada = await signInWithBot('ada');
    const token = credentialOf(await computer(ada, 'i1', []));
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
});

describe('a Plugin calling MCP with its Credential', () => {
  it('reaches its own Plugin only, unless it is Bot', async () => {
    const ada = await signInWithBot('ada');
    await as(ada, (m) => m.AddPlugin({ source: NOTES_SOURCE, computer: null }));
    const todos = credentialOf(
      await computer(ada, 'p1', ['todos', 'notes']),
      'todos',
    );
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
  });

  it('is refused once its Computer Key no longer signs it, or its time is past', async () => {
    const ada = await signInWithBot('ada');
    const bot = credentialOf(await computer(ada, 'p2', ['todos']));
    await runningAll(ada, (m) =>
      m.Report({ ...reportOf('p2', { ready: ['todos'] }), key: 'rotated' }),
    );
    expect((await rpc(ALL, bot, { method: 'tools/list' })).status).toBe(401);
    const fresh = credentialOf(await computer(ada, 'p3', ['todos']));
    setNow(Date.now() + 11 * 60_000);
    expect((await rpc(ALL, fresh, { method: 'tools/list' })).status).toBe(401);
  });

  it('is not Bot when bot was added by its address, even from Connect’s own repository', async () => {
    const bob = await signInWithTodos('bob');
    await as(bob, (m) =>
      m.AddPlugin({
        source: `github.com/pkishorez/monorepo#${BOT}`,
        computer: null,
      }),
    );
    expect(
      (await as(bob, (m) => m.PluginList())).find(({ name }) => name === BOT),
    ).toMatchObject({ official: false });
    const own = credentialOf(await computer(bob, 'b3', ['todos']));
    expect((await toolsAt(ALL, own)).map(({ name }) => name)).toEqual([
      'computers',
    ]);
  });

  it('is Bot only for the official bot with reach all, never one from a folder or an address', () => {
    const entry = (source: PluginSource): PluginEntry => ({
      name: BOT,
      official: isOfficial(source),
      off: [],
      source,
    });
    const own = { _tag: 'Plugin', name: BOT };
    expect(
      credentialCaller(entry({ _tag: 'Official', plugin: BOT }), 'all'),
    ).toEqual({ _tag: 'Bot' });
    expect(
      credentialCaller(entry({ _tag: 'Official', plugin: BOT }), undefined),
    ).toEqual(own);
    expect(
      credentialCaller(
        entry({ _tag: 'Folder', path: `/plugins/${BOT}` }),
        'all',
      ),
    ).toEqual(own);
    expect(
      credentialCaller(
        entry({
          _tag: 'GitHub',
          owner: 'pkishorez',
          repo: 'monorepo',
          plugin: BOT,
        }),
        'all',
      ),
    ).toEqual(own);
  });
});

describe('a Chat calling MCP with its Chat credential', () => {
  const chatOf = (user: User, computer: string, target: string, at = now) =>
    signChatCredential(`key-${computer}`, {
      user: user.id,
      computer,
      plugin: 'todos',
      target,
      at,
    });

  it("sees only its Plugin's tools, on its Target only", async () => {
    const ada = await signInWithBot('ada');
    await computer(ada, 'ch1', ['todos', 'notes']);
    await computer(ada, 'ch2', ['todos']);
    const chat = await chatOf(ada, 'ch1', 'ch2');
    const tools = await toolsAt(ALL, chat);
    expect(tools.map(({ name }) => name)).toEqual([
      'todos__add_todo',
      'todos__list_todos',
      'computers',
    ]);
    expect(tools[0]!.inputSchema.properties!['computer']!.enum).toEqual([
      'ch2',
    ]);
    const listed = await call(ALL, chat, 'computers', {});
    expect(listed.result.structuredContent).toEqual({
      computers: [{ id: 'ch2', name: 'ch2', online: true, apps: TODOS_APP }],
    });
    const added = await call(ALL, chat, 'todos__add_todo', { text: 'tea' });
    expect(added.result).toMatchObject({
      isError: false,
      structuredContent: { text: 'tea', at: 'ch2' },
    });
    const elsewhere = await call(ALL, chat, 'todos__list_todos', {
      computer: 'ch1',
    });
    expect(elsewhere.result.isError).toBe(true);
    expect(heard.every(({ computer: at }) => at === 'ch2')).toBe(true);
  });

  it('is refused when expired, signed by another key, or about a Computer not yours', async () => {
    const ada = await signInWithBot('ada');
    const bob = await signInWithTodos('bob');
    await computer(ada, 'cx1', ['todos']);
    await computer(bob, 'bx1', ['todos']);
    const old = await chatOf(
      ada,
      'cx1',
      'cx1',
      now - CHAT_CREDENTIAL_MAX_AGE - 1,
    );
    expect((await rpc(ALL, old, { method: 'tools/list' })).status).toBe(401);
    const forged = await signChatCredential('not-the-key', {
      user: ada.id,
      computer: 'cx1',
      plugin: 'todos',
      target: 'cx1',
      at: now,
    });
    expect((await rpc(ALL, forged, { method: 'tools/list' })).status).toBe(401);
    const foreign = await chatOf(ada, 'cx1', 'bx1');
    expect((await rpc(ALL, foreign, { method: 'tools/list' })).status).toBe(
      401,
    );
  });
});

describe('a tool from a Plugin built before risk', () => {
  it('gets a Risk from its hints, asking rather than not', () => {
    const tool = (annotations: unknown) =>
      withRisk({ name: 'x', inputSchema: {}, annotations })['_meta'];
    expect(tool({ readOnlyHint: true })).toEqual({ 'connect/risk': 'safe' });
    expect(tool({ readOnlyHint: false })).toEqual({
      'connect/risk': 'warning',
    });
    expect(tool({ destructiveHint: true })).toEqual({
      'connect/risk': 'danger',
    });
    expect(tool(undefined)).toEqual({ 'connect/risk': 'warning' });
    expect(
      withRisk({
        name: 'x',
        inputSchema: {},
        _meta: { 'connect/risk': 'danger', other: 1 },
      })['_meta'],
    ).toEqual({ 'connect/risk': 'danger', other: 1 });
  });
});
