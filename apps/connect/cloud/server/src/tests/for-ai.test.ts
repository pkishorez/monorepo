import { Effect, Stream } from 'effect';
import { McpSchema } from 'effect/ai';
import { FetchHttpClient, HttpRouter } from 'effect/http';
import { beforeEach, expect, it, vi } from 'vitest';
import { fakeGuard } from '@kestack/auth-toolkit/fake';
import {
  askPage,
  askTool,
  askTools,
  MCP_PATH,
  mcpRoute,
  offerTools,
} from '@kestack/connect-contracts/mcp';
import { cloudHandler } from '../index.ts';
import { Computers } from '../services/computers/contract/index.ts';
import { freshCloud, SITE } from './fixture.ts';

const SEE = 'apps:see';
const CHANGE = 'apps:change';

const tool = (name: string, readOnlyHint?: boolean) =>
  new McpSchema.Tool({
    name,
    inputSchema: {
      type: 'object',
      properties: { title: { type: 'string' } },
      required: ['title'],
    },
    ...(readOnlyHint !== undefined && { annotations: { readOnlyHint } }),
  });

const LIST = tool('todos_list', true);
const ADD = tool('todos_add', false);
const UNMARKED = tool('todos_unmarked');

type Answer = (request: Request) => Promise<Response>;

let cloud = freshCloud();
let computers = new Map<string, Answer>();

beforeEach(() => {
  cloud = freshCloud();
  computers = new Map();
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const answer = computers.get(new URL(request.url).origin);
    return answer === undefined
      ? Promise.reject(new TypeError('No such computer'))
      : answer(request);
  });
});

const connectOn = (id: string, tools: ReadonlyArray<McpSchema.Tool>): Answer =>
  HttpRouter.toWebHandler(
    mcpRoute(
      offerTools(
        Effect.succeed(
          tools.map((offered) => ({
            tool: offered,
            page: Effect.succeed(`<p>Cards of ${id}</p>`),
            call: (args) =>
              Effect.succeed(
                new McpSchema.CallToolResult({
                  content: [
                    {
                      type: 'text',
                      text: `${offered.name} on ${id}: ${JSON.stringify(args)}`,
                    },
                  ],
                }),
              ),
          })),
        ),
        Stream.empty,
      ),
      { name: 'connect', version: '1', path: MCP_PATH, key: `key-${id}` },
    ),
    { disableLogger: true },
  ).handler as Answer;

const checkIn = (
  computerId: string,
  {
    name = computerId,
    userId = 'ada',
    key = `key-${computerId}`,
    at,
    tools,
  }: {
    readonly name?: string;
    readonly userId?: string;
    readonly key?: string;
    readonly at?: string;
    readonly tools?: ReadonlyArray<McpSchema.Tool>;
  },
) => {
  const address = at ?? `https://${computerId}.trycloudflare.com`;
  if (tools !== undefined) computers.set(address, connectOn(computerId, tools));
  const by = { userId, signInId: `sign-in-${computerId}` };
  return cloud.run(
    Effect.gen(function* () {
      const { launcherCheckedIn, connectCheckedIn } = yield* Computers;
      yield* launcherCheckedIn(by, {
        computerId,
        name,
        launcherVersion: '1.0.0',
        problem: null,
      });
      yield* connectCheckedIn(by, {
        computerId,
        serverSha256: 'its-file',
        status: { _tag: 'Online', address, key },
      });
    }),
  );
};

const asAi = (...scopes: ReadonlyArray<string>) => {
  const handler = cloudHandler({
    site: SITE,
    services: cloud.services,
    guardFor: (callers, address) =>
      fakeGuard({
        callers,
        address,
        as: {
          kind: 'token',
          user: { id: 'ada', email: 'ada@kestack.test', name: 'Ada' },
          client: { id: 'an-ai' },
          scopes,
        },
      }),
  });
  computers.set(SITE, handler);
  const address = { url: `${SITE}${MCP_PATH}`, key: 'a-token' };
  return {
    tools: () =>
      askTools(address).pipe(
        Effect.provide(FetchHttpClient.layer),
        Effect.runPromise,
      ),
    page: (asked: McpSchema.Tool) =>
      askPage(address, asked).pipe(
        Effect.provide(FetchHttpClient.layer),
        Effect.runPromise,
      ),
    call: (asked: McpSchema.Tool, args: Readonly<Record<string, unknown>>) =>
      askTool(address, asked, args).pipe(
        Effect.map(({ content, isError }) => ({
          isError: isError === true,
          text: content.map((part) => ('text' in part ? part.text : '')).join(),
        })),
        Effect.provide(FetchHttpClient.layer),
        Effect.runPromise,
      ),
  };
};

const names = (tools: ReadonlyArray<McpSchema.Tool>) =>
  tools.map(({ name }) => name);

it("offers an AI the tools of a person's computer, and passes a call on", async () => {
  await checkIn('macbook', { tools: [LIST, ADD] });
  const ai = asAi(SEE, CHANGE);
  expect(await ai.tools()).toMatchObject([
    { name: 'todos_list', inputSchema: LIST.inputSchema },
    { name: 'todos_add', inputSchema: ADD.inputSchema },
  ]);
  expect(await ai.call(ADD, { title: 'Milk' })).toEqual({
    isError: false,
    text: 'todos_add on macbook: {"title":"Milk"}',
  });
});

it('gives an AI the page its cards are drawn in', async () => {
  const show = new McpSchema.Tool({
    ...LIST,
    name: 'todos_show',
    _meta: { ui: { resourceUri: 'ui://todos/one.html' } },
  });
  await checkIn('macbook', { tools: [show] });
  const ai = asAi(SEE);
  const [offered] = await ai.tools();
  expect(await ai.page(offered!)).toBe('<p>Cards of macbook</p>');
});

it('lets an AI that may only see use only the tools that say they change nothing', async () => {
  await checkIn('macbook', { tools: [LIST, ADD, UNMARKED] });
  const ai = asAi(SEE);
  expect(names(await ai.tools())).toEqual(['todos_list']);
  await expect(ai.call(ADD, { title: 'Milk' })).rejects.toThrow();
  await expect(ai.call(UNMARKED, { title: 'Milk' })).rejects.toThrow();
});

it('asks which computer when several have the same tool', async () => {
  await checkIn('macbook', { tools: [LIST, ADD] });
  await checkIn('mini', { tools: [ADD] });
  const ai = asAi(SEE, CHANGE);
  const tools = await ai.tools();
  expect(names(tools)).toEqual(['todos_list', 'todos_add']);
  const [list, add] = tools as [McpSchema.Tool, McpSchema.Tool];
  expect(list.inputSchema).toEqual(LIST.inputSchema);
  expect(add.inputSchema).toMatchObject({
    properties: { onComputer: { enum: ['macbook', 'mini'] } },
    required: ['title', 'onComputer'],
  });
  expect(
    await ai.call(add, { title: 'Milk', onComputer: 'mini' }),
  ).toMatchObject({ text: 'todos_add on mini: {"title":"Milk"}' });
  expect(await ai.call(add, { title: 'Milk' })).toEqual({
    isError: true,
    text: 'Say onComputer: one of macbook, mini.',
  });
});

it('refuses a call for a computer that went away, and never runs it on another', async () => {
  await checkIn('macbook', { tools: [ADD] });
  await checkIn('mini', { tools: [ADD] });
  const ai = asAi(CHANGE);
  const [add] = await ai.tools();
  computers.delete('https://macbook.trycloudflare.com');
  expect(await ai.call(add!, { title: 'Milk', onComputer: 'macbook' })).toEqual(
    { isError: true, text: 'Say onComputer: one of mini.' },
  );
});

it.each([
  [true, false],
  [false, true],
])(
  'asks for the permission to change when only one computer says a tool changes nothing',
  async (onFirst, onSecond) => {
    await checkIn('macbook', { tools: [tool('todos_do', onFirst)] });
    await checkIn('mini', { tools: [tool('todos_do', onSecond)] });
    expect(await asAi(SEE).tools()).toEqual([]);
    expect(names(await asAi(CHANGE).tools())).toEqual(['todos_do']);
  },
);

it.each([
  'https://elsewhere.test',
  'http://macbook.trycloudflare.com',
  'https://macbook.trycloudflare.com.elsewhere.test',
  'https://elsewhere.test/#.trycloudflare.com',
])('never asks %s, which is no computer', async (at) => {
  await checkIn('macbook', { at });
  const asked = vi.fn<Answer>(async () => new Response());
  computers.set(new URL(at).origin, asked);
  expect(await asAi(SEE, CHANGE).tools()).toEqual([]);
  expect(asked).not.toHaveBeenCalled();
});

it('follows no redirect', async () => {
  await checkIn('macbook', {});
  const asked = vi.fn<Answer>(async ({ redirect }) => {
    expect(redirect).toBe('manual');
    return Response.redirect('https://elsewhere.test', 307);
  });
  computers.set('https://macbook.trycloudflare.com', asked);
  expect(await asAi(SEE, CHANGE).tools()).toEqual([]);
  expect(asked).toHaveBeenCalledOnce();
});

it('tells computers of the same name apart', async () => {
  await checkIn('aaaa-aaa-1', { name: 'MacBook', tools: [ADD] });
  await checkIn('bbbb-bbb-2', { name: 'MacBook', tools: [ADD] });
  const [add] = await asAi(CHANGE).tools();
  expect(add?.inputSchema).toMatchObject({
    properties: {
      onComputer: { enum: ['MacBook (aaaa-aaa)', 'MacBook (bbbb-bbb)'] },
    },
  });
});

it('leaves out a computer that does not answer, or refuses the key', async () => {
  await checkIn('macbook', { tools: [LIST] });
  await checkIn('asleep', {});
  await checkIn('changed', { key: 'an-old-key', tools: [ADD] });
  expect(names(await asAi(SEE, CHANGE).tools())).toEqual(['todos_list']);
});

it("never offers the tools of another person's computer", async () => {
  await checkIn('macbook', { tools: [LIST] });
  await checkIn('elsewhere', { userId: 'grace', tools: [ADD] });
  expect(names(await asAi(SEE, CHANGE).tools())).toEqual(['todos_list']);
});

it('tells an AI that is not signed in where to sign in, and what it may ask for', async () => {
  const handler = cloudHandler({
    site: SITE,
    services: cloud.services,
    guardFor: (callers, address) => fakeGuard({ callers, address, as: null }),
  });
  const refused = await handler(
    new Request(`${SITE}${MCP_PATH}`, { method: 'POST', body: '{}' }),
  );
  expect(refused.status).toBe(401);
  const page = /resource_metadata="([^"]+)"/.exec(
    refused.headers.get('www-authenticate') ?? '',
  )?.[1];
  expect(page).toBeDefined();
  const described = await handler(new Request(page!));
  expect(await described.json()).toMatchObject({
    resource: `${SITE}${MCP_PATH}`,
    scopes_supported: [SEE, CHANGE],
  });
});
