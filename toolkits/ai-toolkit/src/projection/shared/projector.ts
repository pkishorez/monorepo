import type { Message, Part, Question, Reply } from './message.ts';

export const LIMIT = 4000;

const chunkOf = (message: Message): Chunk | undefined => {
  const [only, ...rest] = message.parts;
  return only?.type === 'chunk' && rest.length === 0 ? only : undefined;
};

const continues = (before: Chunk, after: Chunk): boolean =>
  before.channel === after.channel && before.stream === after.stream;

const covers = (whole: Part, chunk: Chunk): boolean =>
  (whole.type === 'text' || whole.type === 'reasoning') &&
  whole.type === chunk.channel &&
  (chunk.stream === undefined ||
    whole.stream === undefined ||
    whole.stream === chunk.stream);

const dropCovered = (out: Array<Message>, message: Message): void => {
  for (let index = out.length - 1; index >= 0; index--) {
    const before = out[index];
    if (before === undefined) return;
    if (before.agent !== message.agent) continue;
    const chunk = chunkOf(before);
    if (
      chunk === undefined ||
      !message.parts.some((part) => covers(part, chunk))
    )
      return;
    out.splice(index, 1);
  }
};

export const join = (
  messages: ReadonlyArray<Message>,
): ReadonlyArray<Message> => {
  const out: Array<Message> = [];
  for (const message of messages) {
    const chunk = chunkOf(message);
    const last = out.at(-1);
    const lastChunk = last === undefined ? undefined : chunkOf(last);
    if (
      chunk !== undefined &&
      last !== undefined &&
      lastChunk !== undefined &&
      last.agent === message.agent &&
      continues(lastChunk, chunk)
    ) {
      out[out.length - 1] = {
        ...last,
        parts: [{ ...lastChunk, text: lastChunk.text + chunk.text }],
      };
      continue;
    }
    if (chunk === undefined) dropCovered(out, message);
    out.push(message);
  }
  return out;
};

export const make = <R, Request, Answer>(
  one: (entry: Entry<R>, context: Required<Context>) => Projected | undefined,
  rest: Omit<Projector<R, Request, Answer>, 'project' | 'one'>,
): Projector<R, Request, Answer> => ({
  ...rest,
  one: (entry, context) => one(entry, { limit: LIMIT, ...context }),
  project: (entries, context) => {
    const full = { limit: LIMIT, ...context };
    return join(
      entries.flatMap((entry) => {
        const projected = one(entry, full);
        return projected === undefined || projected.parts.length === 0
          ? []
          : [{ id: entry.id, at: entry.at, ...projected }];
      }),
    );
  },
});

export interface Entry<R> {
  readonly id: string;
  readonly at: number;
  readonly record: R;
}

export interface Context {
  readonly session: string;
  readonly limit?: number;
}

type Chunk = Extract<Part, { readonly type: 'chunk' }>;

export type Projected = Pick<Message, 'agent' | 'role' | 'parts'>;

export interface Projector<R, Request, Answer> {
  readonly project: (
    entries: ReadonlyArray<Entry<R>>,
    context: Context,
  ) => ReadonlyArray<Message>;
  readonly one: (entry: Entry<R>, context: Context) => Projected | undefined;
  readonly question: (request: Request) => Question | undefined;
  readonly answer: (request: Request, reply: Reply) => Answer | undefined;
  readonly requestId: (request: Request) => string;
  readonly isDelta: (record: R) => boolean;
}
