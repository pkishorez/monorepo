import { Effect, Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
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
import { serve } from '../mcp/index.js';
import { accessTokens } from './access-tokens.js';

const ADDRESS = 'https://todos.example.com/mcp';

const Can = Authz.Permissions({
  Todos: { read: 'See your todos', write: 'Add and change todos' },
});

const Tools = Toolkit.make(
  Authz.shared(Can.Todos.read)(
    Tool.make('read_todos', { success: Schema.String }),
  ),
  Authz.shared(Can.Todos.write)(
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
      // @ts-expect-error "bare" needs Authz.shared
      serve(guard, Bare, handlers, { version: '1' }),
    ).toThrow(/"bare" has no label/);
  });
});
