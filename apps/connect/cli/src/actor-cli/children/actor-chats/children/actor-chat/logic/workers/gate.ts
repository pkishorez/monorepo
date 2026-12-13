import { randomBytes } from 'node:crypto';
import { Clock, Effect } from 'effect';
import { isHeld } from '@kestack/connect-protocol/agent';
import {
  Chats,
  type KeptApproval,
} from '../../../../../../../services/chats/contract/index.js';
import type {
  Called,
  Gate,
  Tool,
} from '../../../../../../../services/door/contract/index.js';
import {
  Target,
  type TargetAt,
  type TargetTool,
} from '../../../../../../../services/target/contract/index.js';
import { LEARNINGS_TOOLS, WAIT } from './prompt.js';

type Args = Readonly<Record<string, unknown>>;

const RESULT_MAX = 4000;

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

export const refused = (why: string): Called => ({
  content: [{ type: 'text', text: why }],
  isError: true,
});

const said = (text: string): Called => ({
  content: [{ type: 'text', text }],
});

export const textOf = (called: Called) =>
  called.content.map((part) => part.text ?? '').join('\n');

export const resultOf = (called: Called) => textOf(called).slice(0, RESULT_MAX);

export const newId = () => randomBytes(9).toString('base64url');

export const TITLE_MAX = 80;

export const FIELD_MAX = 400;

const LEARNING_FIELD = { type: 'string', maxLength: FIELD_MAX };

const learningTools: ReadonlyArray<Tool> = [
  {
    name: LEARNINGS_TOOLS.read,
    description:
      'Reads every learning agents saved about this User and this app on this Computer.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: LEARNINGS_TOOLS.save,
    description:
      'Saves one learning about how this User uses this app, or updates the one with the same title.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', maxLength: TITLE_MAX },
        learned: LEARNING_FIELD,
        why: LEARNING_FIELD,
      },
      required: ['title', 'learned', 'why'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false },
  },
];

const shownOf = (tool: TargetTool): Tool => ({
  name: tool.name,
  ...(tool.description === undefined
    ? {}
    : {
        description:
          !tool.query && isHeld(tool.risk)
            ? `${tool.description} (The User approves this first.)`
            : tool.description,
      }),
  inputSchema: tool.inputSchema,
  annotations: {
    readOnlyHint: tool.query,
    destructiveHint: tool.risk === 'danger',
  },
});

export interface GateParts {
  readonly plugin: string;
  readonly chat: string;
  readonly at: Effect.Effect<TargetAt>;
}

export const makeGate = (parts: GateParts) =>
  Effect.gen(function* () {
    const chats = yield* Chats;
    const target = yield* Target;
    const { plugin, chat } = parts;
    const listed = yield* Effect.cached(
      Effect.flatMap(parts.at, (at) => target.tools(at)).pipe(
        Effect.tapError((away) =>
          Effect.logWarning(`The tools of ${plugin} are away: ${away.why}`),
        ),
        Effect.orElseSucceed((): ReadonlyArray<TargetTool> => []),
      ),
    );
    const note = (text: string) =>
      Effect.flatMap(Clock.currentTimeMillis, (at) =>
        chats.append(plugin, chat, {
          kind: 'chat',
          event: { _tag: 'Noted', text, at },
        }),
      ).pipe(Effect.ignore);
    const hold = (tool: TargetTool, args: Args) =>
      Effect.gen(function* () {
        const input = canonical(args);
        const waiting = (yield* chats.approvals(plugin, chat)).some(
          (row) =>
            row.state === 'waiting' &&
            row.tool === tool.name &&
            row.input === input,
        );
        if (waiting) return refused(WAIT);
        const at = yield* Clock.currentTimeMillis;
        const id = newId();
        const approval: KeptApproval = {
          id,
          chat,
          call: `call-${id}`,
          tool: tool.name,
          input,
          risk: tool.risk === 'danger' ? 'danger' : 'warning',
          state: 'waiting',
          result: null,
          failed: false,
          calledAt: null,
          told: false,
          askedAt: at,
          answeredAt: null,
        };
        yield* chats.putApproval(plugin, approval);
        yield* chats.append(plugin, chat, {
          kind: 'chat',
          event: {
            _tag: 'ApprovalHeld',
            approval: id,
            call: approval.call,
            action: tool.name,
            input: JSON.parse(input) as Record<string, never>,
            risk: approval.risk,
            at,
          },
        });
        return refused(WAIT);
      }).pipe(
        Effect.catch((failed) =>
          Effect.succeed(refused(`It could not be held: ${failed.message}`)),
        ),
      );
    const pass = (tool: TargetTool, args: Args) =>
      Effect.gen(function* () {
        const at = yield* parts.at;
        const called = yield* target
          .call(at, tool.name, args)
          .pipe(Effect.catch(({ why }) => Effect.succeed(refused(why))));
        if (!tool.query)
          yield* note(
            called.isError === true
              ? `${tool.name} failed: ${resultOf(called).slice(0, 200)}`
              : `Done: ${tool.name}`,
          );
        return called;
      });
    const learnings = (name: string, args: Args) =>
      Effect.gen(function* () {
        if (name === LEARNINGS_TOOLS.read) {
          const text = yield* chats.learnings(plugin);
          return said(text.trim() === '' ? 'No learnings yet.' : text);
        }
        const field = (key: string) =>
          typeof args[key] === 'string' ? (args[key] as string).trim() : '';
        const title = field('title');
        const learned = field('learned');
        const why = field('why');
        if (title === '' || learned === '' || why === '')
          return refused(
            'A learning needs a title, what was learned and why it matters.',
          );
        if (
          title.length > TITLE_MAX ||
          learned.length > FIELD_MAX ||
          why.length > FIELD_MAX
        )
          return refused(
            `A learning's title is at most ${TITLE_MAX} characters, and what was learned and why it matters at most ${FIELD_MAX} each.`,
          );
        yield* chats.saveLearning(plugin, {
          title,
          learned,
          why,
          chat,
          at: yield* Clock.currentTimeMillis,
        });
        return said(`Saved: ${title}`);
      }).pipe(
        Effect.catch((failed) => Effect.succeed(refused(failed.message))),
      );
    const instructions = `The ${plugin} app's own actions, and this Computer's learnings about how the User uses it. Some actions wait for the User's approval.`;
    const gate: Gate = {
      instructions,
      tools: Effect.map(listed, (tools) => [
        ...tools
          .filter(
            (tool) =>
              tool.name !== LEARNINGS_TOOLS.read &&
              tool.name !== LEARNINGS_TOOLS.save,
          )
          .map(shownOf),
        ...learningTools,
      ]),
      call: (name, args) =>
        Effect.gen(function* () {
          if (name === LEARNINGS_TOOLS.read || name === LEARNINGS_TOOLS.save)
            return yield* learnings(name, args);
          const tool = (yield* listed).find((each) => each.name === name);
          if (tool === undefined)
            return refused(`There is no tool ${name} in ${plugin} right now.`);
          return !tool.query && isHeld(tool.risk)
            ? yield* hold(tool, args)
            : yield* pass(tool, args);
        }),
    };
    return gate;
  });
