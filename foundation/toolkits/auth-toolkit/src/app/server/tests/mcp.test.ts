import { Effect, Schema } from 'effect';
import { McpSchema, McpServer, Tool, Toolkit } from 'effect/ai';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  createAuthClient: vi.fn(),
}));

vi.mock('better-auth/client', () => ({
  createAuthClient: mocks.createAuthClient,
}));

import { Authz } from '../../authz/index.js';
import { Guard } from '../index.js';
import { serve, serveTools } from '../mcp/index.js';
import { accessTokens } from './access-tokens.js';

const ADDRESS = 'https://todos.example.com/mcp';

const Can = Authz.Permissions({
  Todos: { read: 'See your todos', write: 'Add and change todos' },
});

const Tools = Toolkit.make(
  Authz.thirdParty(Can.Todos.read)(
    Tool.make('read_todos', { success: Schema.String }),
  ),
  Authz.thirdParty(Can.Todos.write)(
    Tool.make('add_todo', { success: Schema.String }),
  ),
);

const guard = Guard.make({
  name: 'Todos',
  authWorker: 'https://auth.example.com',
  address: ADDRESS,
  callers: { websites: 'none', apps: ['todos-cli'], thirdParties: Can },
});

const handlers = Tools.toLayer({
  read_todos: () => Effect.map(Authz.User, ({ user }) => `of ${user.id}`),
  add_todo: () => Effect.succeed('added'),
});

const answer = serve(guard, Tools, handlers, { version: '1.0.0' });

let id = 0;
const rpc = async (
  method: string,
  params: Record<string, unknown>,
  headers: Record<string, string>,
  api = answer,
) => {
  const response = await api(
    new Request(ADDRESS, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': '2026-07-28',
        'mcp-method': method,
        ...(typeof params['name'] === 'string' && {
          'mcp-name': params['name'],
        }),
        ...headers,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: ++id,
        method,
        params: {
          ...params,
          _meta: {
            'io.modelcontextprotocol/protocolVersion': '2026-07-28',
            'io.modelcontextprotocol/clientInfo': {
              name: 'test',
              version: '1',
            },
            'io.modelcontextprotocol/clientCapabilities': {},
          },
        },
      }),
    }),
  );
  const text = await response.text();
  const json = text.startsWith('{')
    ? text
    : text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  return {
    response,
    body: (json === '' ? null : JSON.parse(json)) as any,
  };
};

const toolsOf = ({ body }: Awaited<ReturnType<typeof rpc>>) =>
  body.result?.tools.map(({ name }: { name: string }) => name) ?? body;

beforeEach(() => {
  mocks.createAuthClient.mockReturnValue({ getSession: mocks.getSession });
  mocks.getSession.mockResolvedValue({ data: null });
});
afterEach(() => vi.unstubAllGlobals());

describe('MCP', () => {
  let tokens: Awaited<ReturnType<typeof accessTokens>>;
  beforeAll(async () => {
    tokens = await accessTokens(ADDRESS);
  });

  it("shows and runs only the tools someone else's app has the permission for", async () => {
    tokens.stubKeys();
    const headers = {
      authorization: `Bearer ${await tokens.mint('todos:read')}`,
    };
    expect(toolsOf(await rpc('tools/list', {}, headers))).toEqual([
      'read_todos',
    ]);
    const read = await rpc(
      'tools/call',
      { name: 'read_todos', arguments: {} },
      headers,
    );
    expect(JSON.stringify(read.body)).toContain('of u1');
    const add = await rpc(
      'tools/call',
      { name: 'add_todo', arguments: {} },
      headers,
    );
    expect(add.body.error).toBeDefined();
    expect(JSON.stringify(add.body)).not.toContain('added');
  });

  it('shows every tool to an app of your own', async () => {
    mocks.getSession.mockResolvedValue({
      data: {
        session: { id: 's1', app: 'todos-cli' },
        user: { id: 'u1', email: 'u1@x.com' },
      },
    });
    expect(
      toolsOf(await rpc('tools/list', {}, { authorization: 'Bearer abc' })),
    ).toEqual(['read_todos', 'add_todo']);
  });

  it('gives what is read beside the tools to the person asking', async () => {
    tokens.stubKeys();
    const uri = 'ui://todos/one.html';
    const page = serveTools(guard, Effect.succeed([]), {
      version: '1.0.0',
      resources: McpServer.resource({
        uri,
        name: 'Page',
        content: Effect.map(Authz.User, ({ user }) => `Page of ${user.id}`),
      }),
    });
    const read = await rpc(
      'resources/read',
      { uri },
      {
        authorization: `Bearer ${await tokens.mint('todos:read')}`,
        'mcp-name': uri,
      },
      page,
    );
    expect(JSON.stringify(read.body)).toContain('Page of u1');
    const nobody = await rpc('resources/read', { uri }, {}, page);
    expect(nobody.response.status).toBe(401);
  });

  it('relays a refreshed cookie to a website it lists', async () => {
    mocks.getSession.mockImplementation(async ({ fetchOptions }) => {
      fetchOptions.onSuccess({
        response: new Response(null, {
          headers: { 'set-cookie': 'session=renewed; Path=/; HttpOnly' },
        }),
      });
      return {
        data: {
          session: { id: 's1', app: null },
          user: { id: 'u1', email: 'u1@x.com' },
        },
      };
    });
    const website = 'https://todos.example.com';
    const { response } = await rpc(
      'tools/list',
      {},
      {
        cookie: 'session=old',
        origin: website,
        'sec-fetch-site': 'same-origin',
      },
      serve(
        Guard.make({
          name: 'Todos',
          authWorker: 'https://auth.example.com',
          address: ADDRESS,
          callers: { websites: [website], apps: 'none', thirdParties: Can },
        }),
        Tools,
        handlers,
        { version: '1.0.0' },
      ),
    );
    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie()).toEqual([
      'session=renewed; Path=/; HttpOnly',
    ]);
  });

  it('tells nobody where to ask before anything else', async () => {
    const { response } = await rpc('tools/list', {}, {});
    expect(response.status).toBe(401);
    expect(response.headers.get('www-authenticate')).toBe(
      'Bearer scope="todos:read todos:write", resource_metadata="https://todos.example.com/.well-known/oauth-protected-resource/mcp"',
    );
  });

  it('answers a page of another website that brings a token', async () => {
    tokens.stubKeys();
    const { response } = await rpc(
      'tools/list',
      {},
      {
        authorization: `Bearer ${await tokens.mint('todos:read')}`,
        origin: 'https://inspector.example',
      },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
  });

  it('takes only tools shared under a permission it lists', () => {
    const Bare = Toolkit.make(Tool.make('bare', { success: Schema.String }));
    const handlers = Bare.toLayer({ bare: () => Effect.succeed('') });
    expect(() =>
      // @ts-expect-error "bare" needs Authz.thirdParty
      serve(guard, Bare, handlers, { version: '1' }),
    ).toThrow(/"bare" has no label/);
  });

  describe('to a client that speaks an older MCP', () => {
    const post = async (
      message: Record<string, unknown>,
      headers: Record<string, string> = {},
      api = answer,
    ) => {
      tokens.stubKeys();
      const response = await api(
        new Request(ADDRESS, {
          method: 'POST',
          headers: {
            authorization: `Bearer ${await tokens.mint('todos:read')}`,
            'content-type': 'application/json',
            accept: 'application/json, text/event-stream',
            ...headers,
          },
          body: JSON.stringify({ jsonrpc: '2.0', ...message }),
        }),
      );
      const text = await response.text();
      const json = text.replace(/^data: /, '').trim();
      return {
        response,
        body: (json === '' ? null : JSON.parse(json)) as any,
      };
    };

    it.each(['2025-11-25', '2025-06-18', '2025-03-26'])(
      'answers %s, and gives it no session to bring back',
      async (version) => {
        const hello = await post({
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: version,
            capabilities: {},
            clientInfo: { name: 'old', version: '1' },
          },
        });
        expect(hello.body.result).toMatchObject({
          protocolVersion: version,
          serverInfo: { name: 'Todos' },
        });
        expect(hello.response.headers.has('mcp-session-id')).toBe(false);
        const speaks = { 'mcp-protocol-version': version };
        const ready = await post(
          { method: 'notifications/initialized' },
          speaks,
        );
        expect(ready.response.status).toBe(202);
        expect(
          toolsOf(await post({ id: 2, method: 'tools/list' }, speaks)),
        ).toEqual(['read_todos']);
        const read = await post(
          { id: 3, method: 'tools/call', params: { name: 'read_todos' } },
          speaks,
        );
        expect(JSON.stringify(read.body)).toContain('of u1');
      },
    );

    it('answers one that never says which version it speaks', async () => {
      expect(toolsOf(await post({ id: 1, method: 'tools/list' }))).toEqual([
        'read_todos',
      ]);
    });

    it('hides and refuses what it has no permission for', async () => {
      const add = await post(
        { id: 1, method: 'tools/call', params: { name: 'add_todo' } },
        { 'mcp-protocol-version': '2025-11-25' },
      );
      expect(JSON.stringify(add.body)).not.toContain('added');
    });
  });

  it('stops the call of an older client that closes its request', async () => {
    tokens.stubKeys();
    const started = Promise.withResolvers<void>();
    const stopped = vi.fn();
    const slow = serveTools(
      guard,
      Effect.succeed([
        {
          tool: new McpSchema.Tool({
            name: 'slow',
            inputSchema: { type: 'object' },
          }),
          permission: Can.Todos.read,
          call: () =>
            Effect.sync(() => started.resolve()).pipe(
              Effect.andThen(Effect.never),
              Effect.onInterrupt(() => Effect.sync(stopped)),
            ),
        },
      ]),
      { version: '1.0.0' },
    );
    const closing = new AbortController();
    const asked = slow(
      new Request(ADDRESS, {
        method: 'POST',
        signal: closing.signal,
        headers: {
          authorization: `Bearer ${await tokens.mint('todos:read')}`,
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          'mcp-protocol-version': '2025-11-25',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name: 'slow' },
        }),
      }),
    ).catch(() => undefined);
    await started.promise;
    expect(stopped).not.toHaveBeenCalled();
    closing.abort();
    await vi.waitFor(() => expect(stopped).toHaveBeenCalledOnce());
    await asked;
  });

  describe('with tools that change', () => {
    let running = ['read', 'write'] as ReadonlyArray<'read' | 'write'>;
    const called = vi.fn();
    const changing = serveTools(
      guard,
      Effect.map(Authz.User, ({ user }) =>
        running.map((what) => ({
          tool: new McpSchema.Tool({
            name: `${what}_todos`,
            inputSchema: { type: 'object' },
          }),
          permission: Can.Todos[what],
          call: (args) =>
            Effect.sync(() => {
              called(what, args);
              return new McpSchema.CallToolResult({
                content: [{ type: 'text', text: `${what} of ${user.id}` }],
              });
            }),
        })),
      ),
      { version: '1.0.0' },
    );

    const asked = async (method: string, params: Record<string, unknown>) => {
      tokens.stubKeys();
      return rpc(
        method,
        params,
        { authorization: `Bearer ${await tokens.mint('todos:read')}` },
        changing,
      );
    };

    it('shows those there are now, and only those it has the permission for', async () => {
      running = ['read', 'write'];
      expect(toolsOf(await asked('tools/list', {}))).toEqual(['read_todos']);
      running = ['write'];
      expect(toolsOf(await asked('tools/list', {}))).toEqual([]);
    });

    it('calls one as the person, and never one it does not show', async () => {
      running = ['read', 'write'];
      const read = await asked('tools/call', {
        name: 'read_todos',
        arguments: { from: 3 },
      });
      expect(JSON.stringify(read.body)).toContain('read of u1');
      expect(called).toHaveBeenCalledWith('read', { from: 3 });
      called.mockClear();
      const write = await asked('tools/call', {
        name: 'write_todos',
        arguments: {},
      });
      expect(write.body.error).toBeDefined();
      expect(called).not.toHaveBeenCalled();
    });
  });
});
