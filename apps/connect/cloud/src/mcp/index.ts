import { Duration, Effect, Option } from 'effect';
import { BOT, mayCall } from '@kestack/connect-cloud-contract/forward';
import {
  COMPUTERS_TOOL,
  type PluginEntry,
  splitTool,
  toolOf,
} from '@kestack/connect-cloud-contract/hub';
import { type Signed, whoCalls } from './caller.js';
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
  listedTools,
  type Message,
  messageOf,
  ownInitialize,
  pick,
  type Reply,
  type Spot,
  toolFailure,
  toolsOf,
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

interface Plugged {
  readonly entry: PluginEntry;
  readonly computers: ReadonlyArray<McpComputer>;
  readonly spots: ReadonlyArray<Spot>;
}

export const mcpOver = (options: McpOptions) => {
  const { store, forwarding } = options;
  const reachable = forwarding.online;
  const titled = forwarding.title;
  const signedBy = whoCalls({
    computers: store.computers,
    plugins: store.plugins,
    now: options.now,
  });

  const pluggedFor = (signed: Signed) =>
    Effect.gen(function* () {
      const computers = yield* store.computers(signed.user);
      const callable = (plugin: string, computer: string) =>
        mayCall(signed.caller, { plugin, door: 'mcp', computer });
      const entries = (yield* store.plugins(signed.user)).filter(
        (entry) =>
          entry.name !== BOT &&
          computers.some(({ id }) => callable(entry.name, id)),
      );
      return entries.map((entry): Plugged => {
        const on = computers.filter(
          ({ id }) => !entry.off.includes(id) && callable(entry.name, id),
        );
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

  const talkTo = (plugged: Plugged, id: string): Talk | null => {
    const computer = plugged.computers.find((each) => each.id === id);
    return computer === undefined ||
      computer.url === null ||
      !reachable(computer)
      ? null
      : {
          forwarding,
          computer,
          plugin: plugged.entry.name,
        };
  };

  const newestTalks = (plugged: Plugged) =>
    forwarding
      .newestFirst(
        plugged.computers.filter((computer) => reachable(computer)),
        plugged.entry.name,
      )
      .map(({ id }) => talkTo(plugged, id))
      .filter((talk) => talk !== null);

  const toolsFrom = (
    plugged: Plugged,
    message: Message,
    name: (tool: string) => string,
  ) => {
    const [newest, ...others] = newestTalks(plugged);
    if (newest === undefined) return Effect.succeed(null);
    return others
      .reduce(
        (asked, next) => Effect.catch(asked, () => askFor(next, message)),
        askFor(newest, message),
      )
      .pipe(
        Effect.map((reply) => {
          const listed = toolsOf(reply.result);
          return listed === null
            ? null
            : {
                ...listed,
                tools: listedTools(listed.tools, plugged.spots, name),
              };
        }),
      );
  };

  const called = (
    plugged: Plugged,
    message: Message,
    tool: string,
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
    const talk = talkTo(plugged, picked.id);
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

  const forAll = (signed: Signed, message: Message) =>
    Effect.gen(function* () {
      const plugged = yield* pluggedFor(signed);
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
              toolsFrom(each, listing, (tool) =>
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
                (yield* store.computers(signed.user))
                  .filter(
                    (computer) =>
                      signed.caller._tag !== 'Chat' ||
                      plugged.some(({ spots }) =>
                        spots.some(({ id }) => id === computer.id),
                      ),
                  )
                  .map((computer) => ({
                    id: computer.id,
                    name: computer.displayName ?? computer.name,
                    online: reachable(computer),
                    apps: plugged
                      .filter(({ spots }) =>
                        spots.some(({ id }) => id === computer.id),
                      )
                      .map(({ entry, computers }) => ({
                        name: entry.name,
                        title: titled(computers, entry.name),
                      })),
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
          return yield* called(found, message, split.tool);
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

  return (request: Request) =>
    Effect.runPromise(
      Effect.gen(function* () {
        if (request.headers.get('origin') !== null)
          return problem(
            403,
            'BrowserRefused',
            'MCP is for Bot, not for web pages.',
          );
        const signed = yield* signedBy(request);
        if (signed === null)
          return problem(
            401,
            'NoCredential',
            'Only a Plugin of yours may call this, with its Credential.',
            { 'www-authenticate': 'Bearer realm="connect"' },
          );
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
        return yield* forAll(signed, message);
      }),
    );
};

export { credentialCaller } from './caller.js';

export interface McpStore {
  readonly computers: (
    userId: string,
  ) => Effect.Effect<ReadonlyArray<McpComputer>>;
  readonly plugins: (
    userId: string,
  ) => Effect.Effect<ReadonlyArray<PluginEntry>>;
}

export interface McpOptions {
  readonly store: McpStore;
  readonly forwarding: Forwarding;
  readonly now: () => number;
}

export type { Forwarding, McpComputer, Sent } from './computer.js';
export type { Signed } from './caller.js';
