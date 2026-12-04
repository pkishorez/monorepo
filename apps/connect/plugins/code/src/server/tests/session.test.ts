import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Message, Part } from '@kestack/ai-toolkit/projection';
import { Effect, Schedule, type Scope, Stream } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { clientAt, serving } from '@kestack/connect-plugin/testing/node';
import { fakeServerWith } from '../fake.ts';
import { CodeApi, type Harness, type Session } from '../../contract/index.ts';

const folders: Array<string> = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const dataFolder = () => {
  const data = mkdtempSync(join(tmpdir(), 'code-session-'));
  folders.push(data);
  return data;
};

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const codeAt = (data: string, installed?: ReadonlyArray<Harness>) =>
  Effect.gen(function* () {
    const server = fakeServerWith({
      linger: '1 millis',
      ...(installed === undefined ? {} : { installed, signedOut: [] }),
    });
    const { at } = yield* serving(server, data);
    return yield* clientAt(CodeApi, at);
  });

type Code = Effect.Success<ReturnType<typeof codeAt>>;

const SETTINGS = {
  model: 'default',
  effort: null,
  permission: 'auto',
} as const;

const until = <A, E>(
  read: Effect.Effect<A, E>,
  done: (value: A) => boolean,
): Effect.Effect<A, E | Error> =>
  read.pipe(
    Effect.flatMap((value) =>
      done(value)
        ? Effect.succeed(value)
        : Effect.fail(new Error('not yet') as E | Error),
    ),
    Effect.retry({ schedule: Schedule.spaced('10 millis'), times: 500 }),
  );

const sessionUntil = (
  code: Code,
  id: string,
  done: (session: Session) => boolean,
) =>
  until(
    Effect.map(code.Session({ session: id }), ({ value }) => value),
    done,
  );

const messagesOf = (code: Code, session: string) =>
  Effect.map(
    code.Messages({ session, before: null }),
    ({ messages }) => messages,
  );

const parts = (messages: ReadonlyArray<Message>): ReadonlyArray<Part> =>
  messages.flatMap((message) => message.parts);

const ofType = <T extends Part['type']>(
  messages: ReadonlyArray<Message>,
  type: T,
) =>
  parts(messages).filter(
    (part): part is Extract<Part, { readonly type: T }> => part.type === type,
  );

const ready = (code: Code, harness: Harness = 'claude') =>
  Effect.gen(function* () {
    yield* until(
      Effect.map(
        Stream.runHead(code.Harnesses()),
        (cards) =>
          cards._tag === 'Some' &&
          cards.value.every(({ found }) => found._tag !== 'Checking'),
      ),
      (done) => done,
    );
    yield* code.EnableHarness({ harness });
    return (yield* code.OpenProject({ path: '~/code/app' })).value;
  });

const asked = (code: Code, session: string) =>
  Effect.map(
    Stream.runHead(
      code.Questions({ session }).pipe(Stream.filter((ids) => ids.length > 0)),
    ),
    (head) => (head._tag === 'Some' ? head.value : []),
  );

describe('a whole Session on the fake Claude Code', () => {
  it('starts, streams, steers, is answered, stops, forks and asks aside', () =>
    live(
      Effect.gen(function* () {
        const code = yield* codeAt(dataFolder());
        const project = yield* ready(code);

        const steps = yield* code
          .StartSession({
            id: 'session-one',
            project: project.id,
            where: {
              _tag: 'NewBranch',
              name: null,
              base: 'main',
              worktree: true,
            },
            harness: 'claude',
            settings: SETTINGS,
            text: 'question',
            attachments: [],
          })
          .pipe(Stream.runCollect);
        expect(
          [...steps].map((step) =>
            step._tag === 'Step' ? `${step.step} ${step.state}` : step._tag,
          ),
        ).toEqual([
          'makingWorktree running',
          'makingWorktree done',
          'startingHarness running',
          'startingHarness done',
          'Started',
        ]);
        const started = [...steps].at(-1);
        expect(started?._tag === 'Started' ? started.prompt : null).toMatch(
          /\S/,
        );

        const [request] = yield* asked(code, 'session-one');
        const waiting = yield* sessionUntil(
          code,
          'session-one',
          ({ needsYou }) => needsYou,
        );
        expect(waiting.state).toBe('running');
        expect(waiting.native).not.toBeNull();

        const steered = yield* code.Send({
          session: 'session-one',
          text: 'Also say hello',
          attachments: [],
        });
        expect(steered).toBeNull();

        const question = ofType(
          yield* messagesOf(code, 'session-one'),
          'question',
        )[0]!;
        expect(question.request).toBe(request);
        yield* code.Answer({
          session: 'session-one',
          request: request!,
          reply: { [question.items[0]!.id]: { choices: ['Blue'] } },
        });
        const done = yield* sessionUntil(
          code,
          'session-one',
          ({ state, title }) => state === 'idle' && title === 'apple',
        );
        expect(done.needsYou).toBe(false);
        expect(done.branch).toBe('code/apple');

        const first = yield* messagesOf(code, 'session-one');
        expect(
          ofType(first, 'prompt').map(({ text, steered }) => ({
            text,
            steered,
          })),
        ).toEqual([
          { text: 'question', steered: false },
          { text: 'Also say hello', steered: true },
        ]);
        expect(ofType(first, 'text').at(-1)?.text).toBe('Blue');
        const end = first.find(({ parts }) =>
          parts.some((part) => part.type === 'end'),
        )!;
        expect(ofType([end], 'end')[0]!.status).toBe('completed');

        const sent = yield* code.Send({
          session: 'session-one',
          text: 'question',
          attachments: [],
        });
        expect(sent).toEqual(expect.any(String));
        yield* asked(code, 'session-one');
        yield* code.Stop({ session: 'session-one' });
        const stopped = yield* sessionUntil(
          code,
          'session-one',
          ({ state }) => state === 'cancelled',
        );
        expect(stopped.needsYou).toBe(false);

        const fork = yield* code.Fork({
          session: 'session-one',
          id: 'fork-one',
          at: end.id,
        });
        expect(fork.value.forkedFrom).toEqual({
          session: 'session-one',
          record: end.id,
        });
        expect(
          (yield* messagesOf(code, 'fork-one')).map(({ id }) => id),
        ).toEqual(first.slice(0, first.indexOf(end) + 1).map(({ id }) => id));
        const refused = yield* Effect.flip(
          code.Fork({ session: 'session-one', id: 'fork-two', at: sent! }),
        );
        expect(refused._tag).toBe('NotForkable');

        yield* code.Send({
          session: 'fork-one',
          text: 'Reply with only the word: apple',
          attachments: [],
        });
        const forked = yield* sessionUntil(
          code,
          'fork-one',
          ({ state }) => state === 'idle',
        );
        expect(forked.native).not.toBeNull();
        expect(forked.native).not.toBe(stopped.native);
        const forkMessages = yield* messagesOf(code, 'fork-one');
        expect(ofType(forkMessages, 'text').at(-1)?.text).toBe('apple');
        expect(ofType(forkMessages, 'prompt')).toHaveLength(3);

        yield* code.Aside({ session: 'session-one', text: 'What color?' });
        const aside = ofType(yield* messagesOf(code, 'session-one'), 'aside');
        expect(aside).toEqual([
          { type: 'aside', question: 'What color?', answer: 'apple' },
        ]);
        const after = yield* code.Session({ session: 'session-one' });
        expect(after.value.native).toBe(stopped.native);
        expect(after.value.state).toBe('cancelled');
      }),
    ));

  it('marks a turn left running interrupted at restart and resumes it once', async () => {
    const data = dataFolder();
    await live(
      Effect.gen(function* () {
        const code = yield* codeAt(data);
        const project = yield* ready(code);
        yield* code
          .StartSession({
            id: 'cut-off',
            project: project.id,
            where: { _tag: 'Here' },
            harness: 'claude',
            settings: SETTINGS,
            text: 'question',
            attachments: [],
          })
          .pipe(Stream.runDrain);
        yield* asked(code, 'cut-off');
      }),
    );
    await live(
      Effect.gen(function* () {
        const code = yield* codeAt(data);
        const resumed = yield* sessionUntil(
          code,
          'cut-off',
          ({ state }) => state === 'idle',
        );
        expect(resumed.needsYou).toBe(false);
        const messages = yield* messagesOf(code, 'cut-off');
        expect(ofType(messages, 'end').map(({ status }) => status)).toEqual([
          'failed',
          'completed',
        ]);
        expect(ofType(messages, 'end')[0]!.error).toContain('Cut off');
        expect(ofType(messages, 'prompt').at(-1)?.text).toContain(
          'Code stopped on this Computer',
        );
      }),
    );
  });

  it('keeps attachments, and gives Antigravity no Fork and no Aside', () =>
    live(
      Effect.gen(function* () {
        const code = yield* codeAt(dataFolder(), ['claude', 'antigravity']);
        const project = yield* ready(code, 'antigravity');
        yield* code
          .StartSession({
            id: 'agy',
            project: project.id,
            where: { _tag: 'Here' },
            harness: 'antigravity',
            settings: SETTINGS,
            text: 'create',
            attachments: [
              { name: 'dot.png', type: 'image/png', data: 'iVBORw0KGgo=' },
              { name: 'notes.txt', type: 'text/plain', data: 'aGk=' },
            ],
          })
          .pipe(Stream.runDrain);
        yield* sessionUntil(code, 'agy', ({ state }) => state === 'idle');
        const [prompt] = ofType(yield* messagesOf(code, 'agy'), 'prompt');
        expect(prompt!.text).toBe('create\nAttached file: notes.txt');
        expect(prompt!.images).toEqual([
          {
            mediaType: 'image/png',
            data: 'iVBORw0KGgo=',
            path: expect.stringMatching(
              /^\/fake\/code\/attachments\/agy\/.+-dot\.png$/,
            ),
          },
        ]);
        const aside = yield* Effect.flip(
          code.Aside({ session: 'agy', text: 'What now?' }),
        );
        expect(aside._tag).toBe('NotForkable');
        const fork = yield* Effect.flip(
          code.Fork({ session: 'agy', id: 'agy-fork', at: 'any' }),
        );
        expect(fork._tag).toBe('NotForkable');
      }),
    ));
});
