import { Effect, Stream } from 'effect';
import type { McpSchema } from 'effect/ai';
import type { LiveInstance } from '@kestack/kabuki/types';
import {
  askingWhich,
  failed,
  sayWhich,
  whichAsked,
  withArgument,
} from '@kestack/connect-contracts/mcp';
import { namedComputers } from '../../actor-server/index.ts';
import type { Server } from '../../actor-server/index.ts';
import { appOf, onceStarted } from '../shared/index.ts';
import { NO } from './no.ts';
import { callThere, reach, reachAnew } from './other-computer.ts';

type RunningServer = LiveInstance<typeof Server>;

type Args = Readonly<Record<string, unknown>>;

const ASK = 'askFirst';

const LONGEST_START = '8 seconds';

const awayNow = (computer: string) =>
  `${computer} is away, so nothing was read or changed there. Say so.`;

const offHere = (app: string) =>
  `The User switched ${app} off for this chat, so nothing was read or changed. Say so, and do not look for another way to it.`;

const isDelete = (tool: McpSchema.Tool) =>
  tool.annotations?.destructiveHint === true &&
  tool.annotations.readOnlyHint !== true;

const askingFirst = (tool: McpSchema.Tool) =>
  isDelete(tool)
    ? withArgument(tool, ASK, {
        type: 'string',
        description:
          'The User is asked this before anything is deleted. Name what goes, such as “Delete 3 finished todos?”. For several calls that belong together, give each the same question: it is asked once.',
      })
    : tool;

const offIn = (server: RunningServer, chatId: string) =>
  server.children.assistant.operations.without({ chatId });

export const switchedOff = (server: RunningServer) =>
  Stream.unwrap(
    Effect.map(server.children.assistant.operations.chats(), Stream.fromQueue),
  ).pipe(
    Stream.map((chats) =>
      chats
        .filter(({ without }) => without.length > 0)
        .map(({ chatId, without }) => `${chatId}: ${without.join()}`)
        .toSorted(),
    ),
    Stream.orDie,
  );

export const listTools = (server: RunningServer, chatId: string) =>
  Effect.gen(function* () {
    const without = yield* Effect.orElseSucceed(
      offIn(server, chatId),
      (): ReadonlyArray<string> => [],
    );
    const here = (yield* onceStarted(server, LONGEST_START)).map(
      ({ tool }) => tool,
    );
    const places = namedComputers(server.model);
    const known = yield* Effect.forEach(
      places,
      ({ computerId, isHere }) =>
        isHere
          ? Effect.succeed(here)
          : Effect.map(
              reach(server, computerId),
              (reached) => reached?.tools ?? null,
            ),
      { concurrency: 'unbounded' },
    );
    const tools = new Map(
      [here, ...known]
        .flatMap((some) => some ?? [])
        .toReversed()
        .map((tool) => [tool.name, tool]),
    );
    const offered = [...tools.values()]
      .toReversed()
      .filter(({ name }) => !without.includes(appOf(name)));
    return offered.map((tool) => {
      const has = places.filter(({ apps, isHere }) =>
        isHere
          ? here.some(({ name }) => name === tool.name)
          : apps.includes(appOf(tool.name)),
      );
      return askingWhich(
        askingFirst(tool),
        has.map(({ name }) => name),
      );
    });
  });

export const callTool = (
  server: RunningServer,
  chatId: string,
  name: string,
  given: Args,
) =>
  Effect.gen(function* () {
    const app = appOf(name);
    if ((yield* offIn(server, chatId)).includes(app))
      return failed(offHere(app));
    const {
      which,
      args: { [ASK]: question, ...args },
    } = whichAsked(given);
    const { ask } = server.children.assistant.operations;
    const tools = yield* onceStarted(server, LONGEST_START, app);
    const here = tools.find(({ tool }) => tool.name === name);
    const places = namedComputers(server.model).filter(({ apps, isHere }) =>
      isHere ? here !== undefined : apps.includes(app),
    );
    const names = places.map((place) => place.name);
    const place =
      which === undefined && places.length === 1
        ? places[0]
        : places.find((one) => one.name === which);
    if (place === undefined && names.length > 0) return sayWhich(names);
    const refusalOf = (tool: McpSchema.Tool) =>
      Effect.gen(function* () {
        if (!isDelete(tool)) return null;
        if (typeof question !== 'string' || question.trim() === '')
          return failed(`Say ${ASK}: the question to ask the User.`);
        const computer = names.length > 1 ? (place?.name ?? null) : null;
        const asked = question.trim();
        const allowed = yield* ask({
          chatId,
          ask: {
            _tag: 'Delete',
            askId: JSON.stringify([app, computer, asked]),
            app,
            computer,
            question: asked,
          },
        });
        return allowed === null ? failed(NO) : null;
      });
    if (place === undefined || place.isHere)
      return here === undefined
        ? failed(`${app} is not running now.`)
        : ((yield* refusalOf(here.tool)) ?? (yield* here.call(args)));
    const reached = yield* reachAnew(server, place.computerId);
    if (reached === null) return failed(awayNow(place.name));
    const tool = reached.tools.find((one) => one.name === name);
    if (tool === undefined)
      return failed(`${app} is not running on ${place.name} now.`);
    const refusal = yield* refusalOf(tool);
    if (refusal !== null) return refusal;
    const now = isDelete(tool)
      ? yield* reachAnew(server, place.computerId)
      : reached;
    return now === null
      ? failed(awayNow(place.name))
      : yield* callThere(now, place.name, tool, args);
  }).pipe(
    Effect.catch((error) =>
      Effect.succeed(
        failed('why' in error ? error.why : 'Connect is stopping.'),
      ),
    ),
  );
