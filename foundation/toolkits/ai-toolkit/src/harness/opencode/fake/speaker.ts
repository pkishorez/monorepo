import { Effect } from 'effect';
import type { Asked, Speaker } from '../../shared/index.ts';
import type { Answer, McpInput, SessionOptions } from '../contract/index.js';

export interface Stage {
  readonly tell: (type: string, data: object) => Effect.Effect<void>;
  readonly ask: (form: {
    readonly title: string;
    readonly fields: ReadonlyArray<object>;
  }) => Effect.Effect<Answer | null>;
  readonly play: (recording: string) => Effect.Effect<void>;
}

type Writing = 'text' | 'reasoning';

const SERVER = /^mcp-[0-9a-f]{8}-(.+)$/;

const isAllowed = (
  name: string,
  permissions: SessionOptions['permissions'],
): boolean =>
  (permissions ?? []).some(
    ({ action, effect }) => action === `${name}_*` && effect === 'allow',
  );

export const serversOf = (
  servers: ReadonlyArray<McpInput>,
  permissions: SessionOptions['permissions'],
): ReadonlyMap<string, McpInput> =>
  new Map(
    servers.flatMap((server) => {
      const given = SERVER.exec(server.name)?.[1];
      return given === undefined || !isAllowed(server.name, permissions)
        ? []
        : [[given, server] as const];
    }),
  );

export const mcpOf = (servers: ReadonlyMap<string, McpInput>): Asked['mcp'] =>
  Object.fromEntries(
    [...servers].flatMap(([name, { server }]) =>
      server.type === 'remote'
        ? [[name, { url: server.url, headers: server.headers ?? {} }]]
        : [],
    ),
  );

export const makeSpeaker = (
  { tell, ask, play }: Stage,
  servers: ReadonlyMap<string, McpInput>,
) => {
  const assistantMessageID = `msg_${crypto.randomUUID()}`;
  let ordinal = 0;
  let open:
    | { readonly way: Writing; readonly ordinal: number; words: string }
    | undefined;

  const say = (type: string, data: object) =>
    tell(`session.${type}`, { assistantMessageID, ...data });

  const finish = Effect.suspend(() => {
    if (open === undefined) return Effect.void;
    const { way, ordinal, words } = open;
    open = undefined;
    return say(`${way}.ended`, { ordinal, text: words });
  });

  const writes = (way: Writing) => (words: string) =>
    Effect.gen(function* () {
      if (open?.way !== way) {
        yield* finish;
        open = { way, ordinal, words: '' };
        ordinal += 1;
        yield* say(`${way}.started`, { ordinal: open.ordinal });
      }
      open.words += words;
      yield* say(`${way}.delta`, { ordinal: open.ordinal, delta: words });
    });

  const speaker: Speaker = {
    says: writes('text'),
    thinks: writes('reasoning'),
    uses: (use, work) =>
      Effect.gen(function* () {
        yield* finish;
        const id = `call_${crypto.randomUUID()}`;
        const [name, input] =
          'command' in use
            ? ['shell', { command: use.command }]
            : [
                `${servers.get(use.server)?.name ?? use.server}_${use.tool}`,
                use.args,
              ];
        yield* say('tool.input.started', { id, name });
        yield* say('tool.called', { id, input, executed: false });
        const used = yield* work;
        yield* used.isError === true
          ? say('tool.failed', { id, error: { message: used.text } })
          : say('tool.success', {
              id,
              content: [{ type: 'text', text: used.text }],
            });
        return used;
      }),
    asks: (questions) =>
      Effect.gen(function* () {
        yield* finish;
        const answer = yield* ask({
          title: questions.map(({ question }) => question).join(', '),
          fields: questions.map(({ question, options, isMany = false }) => ({
            key: question,
            title: question,
            type: isMany ? 'multiselect' : 'string',
            required: true,
            options: options.map(({ label, description }) => ({
              value: label,
              label,
              description,
            })),
            custom: true,
          })),
        });
        if (answer === null || !('answer' in answer)) return null;
        return Object.fromEntries(
          Object.entries(answer.answer).map(([question, chosen]) => [
            question,
            [chosen].flat().join(', '),
          ]),
        );
      }),
    plays: (name) => Effect.andThen(finish, play(name)),
  };

  return {
    speaker,
    started: say('step.started', { agent: 'build' }),
    ended: Effect.andThen(
      finish,
      say('step.ended', {
        finish: 'stop',
        cost: 0,
        tokens: {
          input: 10,
          output: 5,
          reasoning: 0,
          cache: { read: 0, write: 0 },
        },
      }),
    ),
  };
};
