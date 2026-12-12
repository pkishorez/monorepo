import { Effect } from 'effect';
import type { StdTableService } from '@kestack/std-toolkit/db';
import type {
  AppPick,
  ApprovalStored,
  BotStored,
  botTable,
} from '../../../../../../tables.ts';
import type { Gate } from '../../../../../services/harness/contract/index.ts';
import {
  type Called,
  type Place,
  type Tool,
  Upstream,
} from '../../../../../services/upstream/contract/index.ts';
import { botNow, putApproval } from '../../../../logic/shared/index.ts';

const COMPUTER = Upstream.COMPUTER;

const COMPUTERS = Upstream.COMPUTERS;

type Args = Readonly<Record<string, unknown>>;

export type Checked =
  | { readonly _tag: 'Refused'; readonly why: string }
  | {
      readonly _tag: 'Go';
      readonly tool: Tool;
      readonly args: Args;
      readonly ask: boolean;
      readonly computer: string | null;
    };

const sorted = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(sorted)
    : typeof value === 'object' && value !== null
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((key) => [
              key,
              sorted((value as Record<string, unknown>)[key]),
            ]),
        )
      : value;

export const canonical = (args: Args) => JSON.stringify(sorted(args));

export const pluginOf = (name: string) => name.split('__')[0] ?? '';

const refused = (why: string): Called => ({
  content: [{ type: 'text', text: why }],
  isError: true,
});

const pickOf = (bot: BotStored, plugin: string): AppPick | null =>
  plugin === 'bot'
    ? null
    : (bot.apps.find((app) => app.plugin === plugin) ?? null);

const enumOf = (tool: Tool): ReadonlyArray<string> | null => {
  const properties = tool.inputSchema['properties'];
  const computer =
    typeof properties === 'object' && properties !== null
      ? (properties as Record<string, unknown>)[COMPUTER]
      : undefined;
  const listed =
    typeof computer === 'object' && computer !== null
      ? (computer as Record<string, unknown>)['enum']
      : undefined;
  return Array.isArray(listed)
    ? listed.filter((id): id is string => typeof id === 'string')
    : null;
};

const allowedOn = (pick: AppPick, tool: Tool) => {
  const offered = enumOf(tool);
  if (pick.computers === null) return offered;
  return offered === null
    ? pick.computers
    : offered.filter((id) => pick.computers!.includes(id));
};

const narrowed = (
  tool: Tool,
  allowed: ReadonlyArray<string> | null,
  places: ReadonlyArray<Place>,
): Tool => {
  if (allowed === null) return tool;
  const properties = (tool.inputSchema['properties'] ?? {}) as Record<
    string,
    unknown
  >;
  const required = Array.isArray(tool.inputSchema['required'])
    ? (tool.inputSchema['required'] as ReadonlyArray<string>).filter(
        (key) => key !== COMPUTER,
      )
    : [];
  const named = allowed.map(
    (id) => `${id} (${places.find((place) => place.id === id)?.name ?? id})`,
  );
  return {
    ...tool,
    inputSchema: {
      ...tool.inputSchema,
      properties: {
        ...properties,
        [COMPUTER]: {
          type: 'string',
          enum: [...allowed],
          description: `The id of the Computer to run it on: ${named.join(', ')}.${allowed.length > 1 ? ' Required.' : ' Optional.'}`,
        },
      },
      required: allowed.length > 1 ? [...required, COMPUTER] : required,
    },
  };
};

const computersTool: Tool = {
  name: COMPUTERS,
  description:
    'Lists the Computers this bot may use: each one’s id, name, whether it is online, and the apps on it this bot may use.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true, destructiveHint: false },
};

export const needsAsking = (tool: Tool, pick: AppPick) =>
  pick.ask && tool.annotations?.destructiveHint === true;

export const checkWith = (
  bot: BotStored,
  tools: ReadonlyArray<Tool>,
  places: ReadonlyArray<Place>,
  name: string,
  given: Args,
): Checked => {
  const plugin = pluginOf(name);
  const pick = pickOf(bot, plugin);
  if (pick === null)
    return {
      _tag: 'Refused',
      why: `This bot may not use ${plugin}. The person did not tick it.`,
    };
  const tool = tools.find((each) => each.name === name);
  if (tool === undefined)
    return { _tag: 'Refused', why: `There is no tool ${name} right now.` };
  const allowed = allowedOn(pick, tool);
  const asked = given[COMPUTER];
  let args = given;
  let computer: string | null = typeof asked === 'string' ? asked : null;
  if (asked !== undefined) {
    if (
      typeof asked !== 'string' ||
      (allowed !== null && !allowed.includes(asked))
    ) {
      const where =
        places.find((place) => place.id === asked)?.name ?? String(asked);
      return {
        _tag: 'Refused',
        why: `This bot may not use ${plugin} on ${where}. The person did not tick that Computer.`,
      };
    }
  } else if (allowed !== null && pick.computers !== null) {
    if (allowed.length === 0)
      return {
        _tag: 'Refused',
        why: `None of the Computers this bot may use runs ${plugin}.`,
      };
    if (allowed.length > 1)
      return {
        _tag: 'Refused',
        why: `Pass ${COMPUTER} as one of: ${allowed.join(', ')}.`,
      };
    computer = allowed[0]!;
    args = { ...given, [COMPUTER]: computer };
  }
  return { _tag: 'Go', tool, args, ask: needsAsking(tool, pick), computer };
};

export interface GateParts {
  readonly bot: string;
  readonly asked: (approval: ApprovalStored) => Effect.Effect<void>;
}

const textOf = (called: Called) =>
  called.content.map((part) => part.text ?? '').join('\n');

const RESULT_MAX = 4000;

const GONE = 'Its bot was removed.';

export const makeGate = (parts: GateParts) =>
  Effect.gen(function* () {
    const upstream = yield* Upstream;
    const table =
      yield* Effect.context<
        StdTableService<typeof botTable.meta.logicalName>
      >();
    const bot = botNow(parts.bot);
    const tools = Effect.orElseSucceed(
      upstream.tools,
      () => [] as ReadonlyArray<Tool>,
    );
    const places = Effect.orElseSucceed(
      upstream.computers,
      () => [] as ReadonlyArray<Place>,
    );
    const check = (name: string, args: Args) =>
      Effect.map(
        Effect.all([bot, tools, places]),
        ([now, listed, where]): Checked =>
          now === null
            ? { _tag: 'Refused', why: GONE }
            : checkWith(now, listed, where, name, args),
      );
    const forwarded = (name: string, args: Args) =>
      upstream
        .call(name, args)
        .pipe(Effect.catch(({ why }) => Effect.succeed(refused(why))));
    const wrote = (approval: ApprovalStored) =>
      Effect.andThen(putApproval(approval), parts.asked(approval));
    const settle = (approval: ApprovalStored) =>
      Effect.gen(function* () {
        const called: ApprovalStored = { ...approval, state: 'called' };
        yield* wrote(called);
        const checked = yield* check(
          approval.tool,
          JSON.parse(approval.input) as Args,
        );
        const answer =
          checked._tag === 'Refused'
            ? refused(checked.why)
            : yield* forwarded(approval.tool, checked.args);
        const settled: ApprovalStored = {
          ...called,
          result: textOf(answer).slice(0, RESULT_MAX),
          failed: answer.isError === true,
        };
        yield* wrote(settled);
      });
    const gate: Gate = {
      tools: Effect.gen(function* () {
        const now = yield* bot;
        if (now === null) return [computersTool];
        const listed = yield* tools;
        const where = yield* places;
        const shown = listed.flatMap((tool) => {
          const pick = pickOf(now, pluginOf(tool.name));
          if (pick === null) return [];
          const allowed = allowedOn(pick, tool);
          return allowed !== null && allowed.length === 0
            ? []
            : [narrowed(tool, allowed, where)];
        });
        return [...shown, computersTool];
      }).pipe(Effect.provideContext(table)),
      call: (name, given) =>
        Effect.gen(function* () {
          if (name === COMPUTERS) {
            const now = yield* bot;
            const where = yield* places;
            const computers = where.flatMap((place) => {
              const apps = place.apps.filter((app) => {
                const pick = now === null ? null : pickOf(now, app.name);
                return (
                  pick !== null &&
                  (pick.computers === null || pick.computers.includes(place.id))
                );
              });
              return apps.length === 0 ? [] : [{ ...place, apps }];
            });
            return {
              content: [{ type: 'text', text: JSON.stringify({ computers }) }],
              structuredContent: { computers },
            };
          }
          const checked = yield* check(name, given);
          if (checked._tag === 'Refused') return refused(checked.why);
          return checked.ask
            ? refused(
                'This needs the person’s approval first. It is waiting in their Inbox; do not try it again.',
              )
            : yield* forwarded(name, checked.args);
        }).pipe(Effect.provideContext(table)),
    };
    return { gate, check, places, settle };
  });
