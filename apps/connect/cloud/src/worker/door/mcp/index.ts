import { Duration, Effect, Option } from 'effect';
import {
  connectHost,
  mayCall,
  type PageAt,
  pageHost,
} from '@kestack/connect-protocol/forward';
import { MCP_PATH } from '@kestack/connect-protocol/heartbeat';
import {
  COMPUTERS_TOOL,
  type McpLink,
  type PluginEntry,
  splitTool,
  toolOf,
} from '@kestack/connect-protocol/hub';
import {
  credentialSource,
  type Signed,
  tokenSource,
  whoCalls,
} from './caller.js';
import {
  askFor,
  type Forwarding,
  type McpComputer,
  passFor,
  type Talk,
} from './computer.js';
import {
  answer,
  callOf,
  computersAnswer,
  computersTool,
  failure,
  keptInitialize,
  listedTools,
  type Message,
  messageOf,
  ownInitialize,
  pick,
  type Reply,
  type Spot,
  toolFailure,
  toolsOf,
  versionOf,
  withoutComputer,
} from './tools.js';

const LIST_WITHIN = Duration.seconds(5);

const NO_STORE = { 'cache-control': 'no-store' };

const problem = (
  status: number,
  error: string,
  why: string,
  headers: Record<string, string> = {},
) =>
  Response.json(
    { error, why },
    { status, headers: { ...NO_STORE, ...headers } },
  );

const replied = (reply: Reply, status = 200) =>
  Response.json(reply, { status, headers: NO_STORE });

const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;

type Place = Pick<PageAt, 'stage' | 'zone'>;

const notFromAPage = (request: Request, place: Place) => {
  const origin = request.headers.get('origin');
  return origin === null || origin === `https://${connectHost(place)}`;
};

interface Plugged {
  readonly entry: PluginEntry;
  readonly computers: ReadonlyArray<McpComputer>;
  readonly spots: ReadonlyArray<Spot>;
}

export const mcpOver = (options: McpOptions) => {
  const { store, forwarding } = options;
  const reachable = forwarding.online;
  const titled = forwarding.title;
  const signedBy = whoCalls([
    tokenSource(store.userOfToken),
    credentialSource({
      computers: store.computers,
      plugins: store.plugins,
      now: options.now,
    }),
  ]);

  const pluggedFor = (signed: Signed) =>
    Effect.gen(function* () {
      const entries = (yield* store.plugins(signed.user)).filter((entry) =>
        mayCall(signed.caller, { plugin: entry.name, door: 'mcp' }),
      );
      const computers = yield* store.computers(signed.user);
      return entries.map((entry): Plugged => {
        const on = computers.filter(({ id }) => !entry.off.includes(id));
        return {
          entry,
          computers: on,
          spots: on.map((computer) => ({
            id: computer.id,
            name: computer.displayName ?? computer.name,
            online: reachable(computer),
          })),
        };
      });
    });

  const talkTo = (
    plugged: Plugged,
    id: string,
    version: string,
  ): Talk | null => {
    const computer = plugged.computers.find((each) => each.id === id);
    return computer === undefined ||
      computer.url === null ||
      !reachable(computer)
      ? null
      : {
          forwarding,
          computer,
          plugin: plugged.entry.name,
          version,
        };
  };

  const newestTalk = (plugged: Plugged, version: string) => {
    const newest = forwarding.newest(
      plugged.computers.filter((computer) => reachable(computer)),
      plugged.entry.name,
    );
    return newest === null ? null : talkTo(plugged, newest.id, version);
  };

  const toolsFrom = (
    plugged: Plugged,
    message: Message,
    version: string,
    name: (tool: string) => string,
  ) => {
    const talk = newestTalk(plugged, version);
    return talk === null
      ? Effect.succeed(null)
      : Effect.map(askFor(talk, message), (reply) => {
          const listed = toolsOf(reply.result);
          return listed === null
            ? null
            : {
                ...listed,
                tools: listedTools(listed.tools, plugged.spots, name),
              };
        });
  };

  const called = (
    plugged: Plugged,
    message: Message,
    tool: string,
    version: string,
  ): Effect.Effect<Response> => {
    const params = callOf(message.params);
    if (params === null)
      return Effect.succeed(
        replied(
          failure(message.id, INVALID_PARAMS, 'tools/call needs a name.'),
        ),
      );
    const { given, params: forwarded } = withoutComputer(params, tool);
    const picked = pick(given, plugged.entry.name, plugged.spots);
    if (picked._tag === 'Refused')
      return Effect.succeed(replied(toolFailure(message.id, picked.why)));
    const talk = talkTo(plugged, picked.id, version);
    if (talk === null) {
      const spot = plugged.spots.find(({ id }) => id === picked.id);
      return Effect.succeed(
        replied(
          toolFailure(message.id, `${spot?.name ?? picked.id} is offline.`),
        ),
      );
    }
    return passFor(talk, { ...message, params: forwarded }).pipe(
      Effect.catch((unanswered) =>
        Effect.succeed(replied(toolFailure(message.id, unanswered.why))),
      ),
    );
  };

  const computerList = (plugged: Plugged) =>
    plugged.spots.map(({ id, name, online }) => ({ id, name, online }));

  const forPlugin = (
    request: Request,
    signed: Signed,
    page: PageAt,
    message: Message,
  ) =>
    Effect.gen(function* () {
      const plugged = (yield* pluggedFor(signed)).find(
        ({ entry }) => entry.name === page.plugin,
      );
      if (plugged === undefined)
        return problem(
          404,
          'PluginNotFound',
          `${page.plugin} is not on your Plugin list.`,
        );
      const version = versionOf(request.headers.get('mcp-protocol-version'));
      const own = {
        name: page.plugin,
        instructions: `${titled(page.plugin)} on your Computers.`,
      };
      switch (message.method) {
        case 'initialize': {
          const talk = newestTalk(plugged, version);
          if (talk === null) return replied(ownInitialize(message, own));
          return yield* askFor(talk, message).pipe(
            Effect.map((reply) => replied(keptInitialize(reply))),
            Effect.catch(() =>
              Effect.succeed(replied(ownInitialize(message, own))),
            ),
          );
        }
        case 'tools/list': {
          const builtIn = computersTool(
            `Lists your Computers that run ${page.plugin}: each one's id, name and whether it is online.`,
          );
          return yield* toolsFrom(
            plugged,
            message,
            version,
            (tool) => tool,
          ).pipe(
            Effect.map((listed) =>
              replied(
                answer(message.id, {
                  ...listed,
                  tools: [...(listed?.tools ?? []), builtIn],
                }),
              ),
            ),
            Effect.catch((unanswered) =>
              Effect.succeed(
                replied(failure(message.id, INTERNAL_ERROR, unanswered.why)),
              ),
            ),
          );
        }
        case 'tools/call': {
          const name = callOf(message.params)?.name;
          if (name === COMPUTERS_TOOL)
            return replied(computersAnswer(message.id, computerList(plugged)));
          return yield* called(plugged, message, name ?? '', version);
        }
      }
      return replied(
        failure(
          message.id,
          METHOD_NOT_FOUND,
          `${message.method} is not served here.`,
        ),
      );
    });

  const forAll = (request: Request, signed: Signed, message: Message) =>
    Effect.gen(function* () {
      const plugged = yield* pluggedFor(signed);
      const version = versionOf(request.headers.get('mcp-protocol-version'));
      switch (message.method) {
        case 'initialize':
          return replied(
            ownInitialize(message, {
              name: 'connect',
              instructions: `Every App on your Computers. A tool is named <app>__<tool>; each takes a computer, and ${COMPUTERS_TOOL} lists your Computers.`,
            }),
          );
        case 'tools/list': {
          const listing: Message = {
            jsonrpc: '2.0',
            ...(message.id === undefined ? {} : { id: message.id }),
            method: 'tools/list',
          };
          const lists = yield* Effect.forEach(
            plugged.filter(({ spots }) => spots.some(({ online }) => online)),
            (each) =>
              toolsFrom(each, listing, version, (tool) =>
                toolOf(each.entry.name, tool),
              ).pipe(
                Effect.timeoutOption(LIST_WITHIN),
                Effect.map(Option.flatMap(Option.fromNullishOr)),
                Effect.catch(() => Effect.succeed(Option.none())),
              ),
            { concurrency: 'unbounded' },
          );
          return replied(
            answer(message.id, {
              tools: [
                ...lists.flatMap((listed) =>
                  Option.isSome(listed) ? listed.value.tools : [],
                ),
                computersTool(
                  "Lists your Computers: each one's id, name, whether it is online, and the Apps on it.",
                ),
              ],
            }),
          );
        }
        case 'tools/call': {
          const name = callOf(message.params)?.name ?? '';
          if (name === COMPUTERS_TOOL)
            return replied(
              computersAnswer(
                message.id,
                (yield* store.computers(signed.user)).map((computer) => ({
                  id: computer.id,
                  name: computer.displayName ?? computer.name,
                  online: reachable(computer),
                  apps: plugged
                    .filter(({ spots }) =>
                      spots.some(({ id }) => id === computer.id),
                    )
                    .map(({ entry }) => entry.name),
                })),
              ),
            );
          const split = splitTool(name);
          const found =
            split === null
              ? undefined
              : plugged.find(({ entry }) => entry.name === split.plugin);
          if (split === null || found === undefined)
            return replied(
              failure(message.id, INVALID_PARAMS, `There is no tool ${name}.`),
            );
          return yield* called(found, message, split.tool, version);
        }
      }
      return replied(
        failure(
          message.id,
          METHOD_NOT_FOUND,
          `${message.method} is not served here.`,
        ),
      );
    });

  const served =
    <P extends Place>(
      answerWith: (
        request: Request,
        signed: Signed,
        message: Message,
        place: P,
      ) => Effect.Effect<Response>,
    ) =>
    (request: Request, place: P) =>
      Effect.gen(function* () {
        if (!notFromAPage(request, place))
          return problem(
            403,
            'BrowserRefused',
            'MCP is for MCP clients, not for web pages.',
          );
        const signed = yield* signedBy(request);
        if (signed === null)
          return problem(401, 'NoToken', 'Send an MCP token as a Bearer.', {
            'www-authenticate': 'Bearer realm="connect"',
          });
        if (request.method !== 'POST')
          return new Response('Method not allowed', {
            status: 405,
            headers: { allow: 'POST' },
          });
        const text = yield* Effect.promise(() => request.text());
        if (text.trimStart().startsWith('['))
          return replied(
            failure(null, INVALID_REQUEST, 'Batches are not served.'),
            400,
          );
        const message = messageOf(text);
        if (message === null)
          return replied(
            failure(null, PARSE_ERROR, 'Not a JSON-RPC message.'),
            400,
          );
        if (message.id === undefined)
          return new Response(null, { status: 202 });
        if (message.method === 'ping') return replied(answer(message.id, {}));
        return yield* answerWith(request, signed, message, place);
      });

  const plugin = served((request, signed, message, page: PageAt) =>
    mayCall(signed.caller, { plugin: page.plugin, door: 'mcp' })
      ? forPlugin(request, signed, page, message)
      : Effect.succeed(
          problem(403, 'NotAllowed', `You may not call ${page.plugin}'s MCP.`),
        ),
  );

  const all = served(forAll);

  const links = (request: Request, place: Place) =>
    Effect.gen(function* () {
      if (!notFromAPage(request, place))
        return problem(
          403,
          'BrowserRefused',
          'MCP is for MCP clients, not for web pages.',
        );
      const signed = yield* signedBy(request);
      if (signed === null)
        return problem(401, 'NoToken', 'Send an MCP token as a Bearer.', {
          'www-authenticate': 'Bearer realm="connect"',
        });
      if (request.method !== 'GET')
        return new Response('Method not allowed', {
          status: 405,
          headers: { allow: 'GET' },
        });
      const listed = (yield* pluggedFor(signed)).map(({ entry }): McpLink => ({
        plugin: entry.name,
        title: titled(entry.name),
        mcp: `https://${pageHost({ ...place, plugin: entry.name })}${MCP_PATH}`,
      }));
      return Response.json(listed, { headers: NO_STORE });
    });

  return {
    plugin: (request: Request, page: PageAt) =>
      Effect.runPromise(plugin(request, page)),
    all: (request: Request, place: Place) =>
      Effect.runPromise(all(request, place)),
    links: (request: Request, place: Place) =>
      Effect.runPromise(links(request, place)),
  };
};

export { credentialCaller } from './caller.js';

export interface McpStore {
  readonly computers: (
    userId: string,
  ) => Effect.Effect<ReadonlyArray<McpComputer>>;
  readonly plugins: (
    userId: string,
  ) => Effect.Effect<ReadonlyArray<PluginEntry>>;
  readonly userOfToken: (token: string) => Effect.Effect<string | null>;
}

export interface McpOptions {
  readonly store: McpStore;
  readonly forwarding: Forwarding;
  readonly now: () => number;
}

export type { Forwarding, McpComputer, Sent } from './computer.js';
export type { Signed } from './caller.js';
