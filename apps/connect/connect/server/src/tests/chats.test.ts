import { Deferred, Effect, Fiber, Option, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { view } from '@kestack/ai-toolkit/projection';
import type { Chat, Message, Session } from '@kestack/ai-toolkit/projection';
import type {
  ChatSeen,
  ChatSettings,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { ChatRecord } from '../services/assistant-data/contract/index.ts';
import { connectOnFakeNet } from './connect.ts';
import type { Started } from './connect.ts';

const STORED: ChatRecord = {
  chatId: 'todos',
  list: 'all',
  title: 'My todos',
  agentId: 'claude',
  settings: { model: null, effort: null, speed: null },
  without: [],
  startedAt: 1,
  saidAt: 1,
  archivedAt: null,
  removedAt: null,
  prompts: [],
  begun: null,
  session: null,
  problem: null,
};

const SONNET: ChatSettings = {
  model: 'sonnet',
  effort: 'low',
  speed: null,
};

const WORKING: Session = {
  type: 'session',
  session: 'before',
  harness: 'claude',
  status: 'working',
  queued: 0,
  questions: [],
  jobs: [],
};

const using = ({ ui }: Started) => {
  const seen = (test: (chats: ReadonlyArray<ChatSeen>) => boolean) =>
    ui['Chats.Watch']().pipe(
      Stream.filter(test),
      Stream.runHead,
      Effect.map(Option.getOrThrow),
      Effect.timeout('3 seconds'),
    );
  const is = (status: ChatSeen['status'], chatId = 'todos') =>
    seen((chats) =>
      chats.some((chat) => chat.chatId === chatId && chat.status === status),
    );
  const drawn = (test: (chat: Chat) => boolean, chatId = 'todos') =>
    ui['Chats.Messages']({ chatId, after: null }).pipe(
      Stream.scan(
        (): ReadonlyArray<Message> => [],
        (before, more) => [...before, ...more.map(({ message }) => message)],
      ),
      Stream.map(view),
      Stream.filter(test),
      Stream.runHead,
      Effect.map(Option.getOrThrow),
      Effect.timeout('3 seconds'),
    );
  const start = (text: string, chatId = 'todos') =>
    ui['Chats.Start']({
      chatId,
      agentId: 'claude',
      settings: SONNET,
      without: [],
      promptId: text,
      text,
      files: [],
    });
  const send = (text: string, chatId = 'todos') =>
    ui['Chats.Send']({ chatId, promptId: text, text, files: [] });
  const settled = (title: string, chatId = 'todos') =>
    Effect.andThen(
      ui['Chats.Rename']({ chatId, title }),
      seen((chats) => chats.some((chat) => chat.title === title)),
    );
  return { seen, is, drawn, start, send, settled };
};

const lines = ({ items }: Chat) =>
  items.map((item) => {
    switch (item.type) {
      case 'prompt':
        return `> ${item.text}`;
      case 'text':
        return item.text;
      case 'end':
        return `${item.status}${item.error === undefined ? '' : `: ${item.error}`}`;
      default:
        return item.type;
    }
  });

const ends = (count: number) => (chat: Chat) =>
  chat.items.filter(({ type }) => type === 'end').length === count;

const connect = (
  test: (
    started: Started & ReturnType<typeof using>,
  ) => Effect.Effect<unknown, unknown>,
  kept: Pick<Parameters<typeof connectOnFakeNet>[0], 'agents' | 'chats'> = {},
) =>
  Effect.runPromise(
    connectOnFakeNet({ apps: [], ...kept }, (started) =>
      test({ ...started, ...using(started) }),
    ),
  );

describe('a chat', () => {
  it('starts with a prompt, is called after it, and goes on in one session', () =>
    connect(({ start, send, drawn, seen, is }) =>
      Effect.gen(function* () {
        yield* start('What is on my list?\nAll of it');
        yield* drawn(ends(1));
        yield* is('Resting');
        yield* send('Thanks');
        const chat = yield* drawn(ends(2));
        expect(lines(chat)).toEqual([
          '> What is on my list?\nAll of it',
          'You said: What is on my list?\nAll of it',
          'completed',
          '> Thanks',
          'You said: Thanks',
          'completed',
        ]);
        const [listed] = yield* seen(() => true);
        expect(listed).toMatchObject({
          title: 'What is on my list?',
          agentId: 'claude',
          prompts: [{ text: 'Thanks' }],
          problem: null,
        });
      }),
    ));

  it('gives only what came after the last message known, then what comes next', () =>
    connect(({ ui, start, send, drawn }) =>
      Effect.gen(function* () {
        yield* start('One');
        yield* drawn(ends(1));
        const all = yield* ui['Chats.Messages']({
          chatId: 'todos',
          after: null,
        }).pipe(Stream.runHead, Effect.map(Option.getOrThrow));
        const after = all.at(-1)?.id ?? '';
        const isWatched = yield* Deferred.make<void>();
        const rest = yield* ui['Chats.Messages']({
          chatId: 'todos',
          after,
        }).pipe(
          Stream.tap(() => Deferred.succeed(isWatched, undefined)),
          Stream.take(3),
          Stream.runCollect,
          Effect.forkChild,
        );
        yield* Deferred.await(isWatched);
        yield* send('Two');
        const [first, ...next] = yield* Fiber.join(rest);
        expect(first).toEqual([]);
        expect(next.flat().every(({ id }) => id > after)).toBe(true);
      }),
    ));

  it('stops halfway, keeping what was said', () =>
    connect(({ ui, pressAgents, start, drawn, is }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldReplies');
        yield* start('Write a story');
        yield* drawn(({ items }) => items.some(({ type }) => type === 'text'));
        yield* is('Working');
        yield* ui['Chats.Stop']({ chatId: 'todos' });
        expect(lines(yield* drawn(ends(1)))).toEqual([
          '> Write a story',
          'You said: ',
          'cancelled',
        ]);
        yield* is('Resting');
      }),
    ));

  it('stops an agent that hangs as it starts, and can go on after', () =>
    connect(({ ui, pressAgents, start, send, drawn, is }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldStarts');
        yield* start('Hello');
        yield* is('Working');
        yield* ui['Chats.Stop']({ chatId: 'todos' });
        expect(lines(yield* drawn(ends(1)))).toEqual(['> Hello', 'cancelled']);
        yield* pressAgents('LetStartsGo');
        yield* send('Again');
        expect(lines(yield* drawn(ends(2))).at(-2)).toBe('You said: Again');
      }),
    ));

  it('stops everything asked, also what its agent has not begun', () =>
    connect(({ ui, pressAgents, start, send, drawn, is }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldStarts');
        yield* start('One');
        yield* send('Two');
        yield* ui['Chats.Stop']({ chatId: 'todos' });
        yield* pressAgents('LetStartsGo');
        yield* is('Resting');
        expect(lines(yield* drawn(ends(2)))).toEqual([
          '> One',
          'cancelled',
          '> Two',
          'cancelled',
        ]);
      }),
    ));

  it('takes the same prompt once, also when it is sent again', () =>
    connect(({ start, send, drawn, is }) =>
      Effect.gen(function* () {
        yield* start('Hello');
        yield* drawn(ends(1));
        yield* send('Again');
        yield* send('Again');
        yield* drawn(ends(2));
        yield* send('Again');
        yield* is('Resting');
        yield* send('Last');
        expect(
          lines(yield* drawn(ends(3))).filter((line) => line.startsWith('>')),
        ).toEqual(['> Hello', '> Again', '> Last']);
      }),
    ));

  it('ignores a prompt said long ago that is sent once more, and rests', () =>
    connect(({ start, send, drawn, is }) =>
      Effect.gen(function* () {
        yield* start('Hello');
        yield* drawn(ends(1));
        yield* send('Again');
        yield* drawn(ends(2));
        yield* send('Last');
        yield* drawn(ends(3));
        yield* send('Again');
        yield* send('Hello');
        yield* is('Resting');
        yield* send('After');
        expect(
          lines(yield* drawn(ends(4))).filter((line) => line.startsWith('>')),
        ).toEqual(['> Hello', '> Again', '> Last', '> After']);
      }),
    ));

  it('takes what is said meanwhile into the reply it is writing', () =>
    connect(({ pressAgents, start, send, drawn, agentHas }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldReplies');
        yield* start('One');
        yield* drawn(({ items }) => items.some(({ type }) => type === 'text'));
        yield* send('Two');
        yield* agentHas('Two');
        yield* pressAgents('LetRepliesGo');
        expect(lines(yield* drawn(ends(1)))).toEqual([
          '> One',
          'You said: One',
          '> Two',
          'completed',
        ]);
      }),
    ));

  it('stops with one Stop, also what was said meanwhile', () =>
    connect(({ ui, pressAgents, start, send, drawn, is, agentHas }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldReplies');
        yield* start('One');
        yield* drawn(({ items }) => items.some(({ type }) => type === 'text'));
        yield* send('Two');
        yield* agentHas('Two');
        yield* ui['Chats.Stop']({ chatId: 'todos' });
        yield* is('Resting');
        yield* pressAgents('LetRepliesGo');
        yield* send('Three');
        expect(
          lines(yield* drawn(ends(3))).filter(
            (line) => !line.startsWith('You said: '),
          ),
        ).toEqual([
          '> One',
          'cancelled',
          '> Two',
          'cancelled',
          '> Three',
          'completed',
        ]);
      }),
    ));

  it('goes on, and can be stopped, when something is said while it replies by itself', () =>
    connect(({ ui, pressAgents, start, send, drawn, is, agentHas }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldReplies');
        yield* pressAgents('Answer', {
          parts: [
            { plays: 'job' },
            { plays: 'wakes' },
            { says: 'The job', atOnce: true },
            { says: ' is done.', atOnce: true },
          ],
        });
        yield* start('Build it');
        yield* drawn(({ items }) =>
          items.some((item) => item.type === 'text' && item.text === 'The job'),
        );
        const asked = ['And test it', 'And ship it'];
        for (const text of asked) {
          yield* send(text);
          yield* agentHas(text);
        }
        yield* pressAgents('LetRepliesGo');
        const chat = yield* drawn((now) =>
          asked.every((text) => lines(now).includes(`> ${text}`)),
        );
        expect(lines(chat)).toContain('> Build it');
        yield* is('Resting');
        yield* pressAgents('HoldReplies');
        yield* send('Once more');
        yield* drawn(({ items }) =>
          items.some(
            (item) => item.type === 'text' && item.text === 'You said: ',
          ),
        );
        yield* ui['Chats.Stop']({ chatId: 'todos' }).pipe(
          Effect.timeout('2 seconds'),
        );
        yield* is('Resting');
      }),
    ));

  it('is stopped while it replies by itself, with what was said meanwhile', () =>
    connect(({ ui, pressAgents, start, send, drawn, is, agentHas }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldReplies');
        yield* pressAgents('Answer', {
          parts: [
            { plays: 'job' },
            { plays: 'wakes' },
            { says: 'The job', atOnce: true },
            { says: ' is done.', atOnce: true },
          ],
        });
        yield* start('Build it');
        yield* drawn(({ items }) =>
          items.some((item) => item.type === 'text' && item.text === 'The job'),
        );
        yield* send('And test it');
        yield* agentHas('And test it');
        yield* ui['Chats.Stop']({ chatId: 'todos' }).pipe(
          Effect.timeout('2 seconds'),
        );
        yield* is('Resting');
        expect(
          lines(yield* drawn((now) => lines(now).includes('> And test it'))).at(
            -1,
          ),
        ).toBe('cancelled');
      }),
    ));

  it('shows everything said meanwhile until the agent reads it', () =>
    connect(({ pressAgents, agentHas, start, send, drawn, settled }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldReplies');
        yield* start('One');
        yield* drawn(({ items }) => items.some(({ type }) => type === 'text'));
        yield* send('Two');
        yield* send('Three');
        yield* agentHas('Two');
        yield* agentHas('Three');
        const [chat] = yield* settled('All three');
        expect(chat?.prompts.map(({ text }) => text)).toEqual(
          expect.arrayContaining(['Two', 'Three']),
        );
        yield* pressAgents('LetRepliesGo');
        expect(lines(yield* drawn(ends(1)))).toEqual([
          '> One',
          'You said: One',
          '> Two',
          '> Three',
          'completed',
        ]);
      }),
    ));

  it('waits for the answer to its question, and asks it no more once that is taken', () =>
    connect(({ ui, pressAgents, start, drawn, seen, is }) =>
      Effect.gen(function* () {
        yield* pressAgents('AskFirst');
        yield* start('Paint it');
        yield* is('Waiting');
        const asked = yield* drawn(({ items }) =>
          items.some(({ type }) => type === 'question'),
        );
        const item = asked.items.find(({ type }) => type === 'question');
        if (item?.type !== 'question') throw new Error('Nothing was asked');
        const { request } = item.question;
        const asks = Effect.map(
          seen(() => true),
          ([chat]) => chat?.asks,
        );
        expect(yield* asks).toEqual([
          { _tag: 'Question', askId: request, question: item.question },
        ]);
        const [color] = item.question.items;
        const [red] = color?.choices ?? [];
        yield* ui['Chats.Answer']({
          chatId: 'todos',
          request,
          reply: { [color?.id ?? '']: { choices: [red?.id ?? ''] } },
        });
        expect(yield* asks).toEqual([]);
        const chat = yield* drawn(ends(1));
        expect(lines(chat).join(' ')).toContain('You chose Red. You said: ');
        const late = yield* Effect.flip(
          ui['Chats.Answer']({
            chatId: 'todos',
            request: 'long gone',
            reply: null,
          }),
        );
        expect(late).toMatchObject({
          why: 'The Assistant no longer waited for it.',
        });
      }),
    ));

  it('says why its agent did not start, or broke halfway', () =>
    connect(({ pressAgents, start, send, drawn }) =>
      Effect.gen(function* () {
        yield* pressAgents('SignOut', { account: 'claude' });
        yield* start('Hello');
        expect(lines(yield* drawn(ends(1)))).toEqual([
          '> Hello',
          'failed: This account is not signed in.',
        ]);
        yield* pressAgents('SignIn', {
          account: 'claude',
          email: 'ada@kestack.dev',
          plan: 'Max',
        });
        yield* pressAgents('HoldReplies');
        yield* send('Again');
        yield* drawn(({ items }) => items.some(({ type }) => type === 'text'));
        yield* pressAgents('Break', { account: 'claude' });
        expect(lines(yield* drawn(ends(2))).at(-1)).toBe(
          'failed: It did not start',
        );
      }),
    ));

  it('is renamed, removed and put back, also while its agent works', () =>
    connect(({ ui, pressAgents, start, drawn, seen, is }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldReplies');
        yield* start('Hello');
        yield* drawn(({ items }) => items.some(({ type }) => type === 'text'));
        yield* ui['Chats.Rename']({ chatId: 'todos', title: ' Greeting ' });
        yield* ui['Chats.Remove']({ chatId: 'todos' });
        yield* seen((chats) => chats.length === 0);
        yield* ui['Chats.Remove']({ chatId: 'todos' });
        yield* ui['Chats.Restore']({ chatId: 'todos' });
        yield* is('Resting');
        const [chat] = yield* seen(() => true);
        expect(chat?.title).toBe('Greeting');
        expect(lines(yield* drawn(ends(1))).at(-1)).toBe('interrupted');
      }),
    ));

  it('is archived with all its work stopped, a background job too, and brought back at rest', () =>
    connect(({ ui, pressAgents, start, send, drawn, seen }) =>
      Effect.gen(function* () {
        yield* pressAgents('Answer', {
          parts: [{ plays: 'site-build-begins' }, { says: 'It builds.' }],
        });
        yield* start('Build it');
        const [busy] = yield* seen(([chat]) => chat?.jobs === 1);
        expect(busy).toMatchObject({ isArchived: false });
        yield* seen(([chat]) => chat?.status === 'Resting');
        yield* ui['Chats.Archive']({ chatId: 'todos' });
        const [archived] = yield* seen(([chat]) => chat?.isArchived === true);
        expect(archived).toMatchObject({ jobs: 0, status: 'Resting' });
        yield* ui['Chats.Unarchive']({ chatId: 'todos' });
        const [back] = yield* seen(([chat]) => chat?.isArchived === false);
        expect(back).toMatchObject({ jobs: 0, status: 'Resting' });
        yield* send('Go on');
        expect(lines(yield* drawn(ends(2)))).not.toContain('interrupted');
      }),
    ));

  it('is archived while it writes, and comes back with what is said in it', () =>
    connect(({ ui, pressAgents, start, send, drawn, seen }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldReplies');
        yield* start('Hello');
        yield* drawn(({ items }) => items.some(({ type }) => type === 'text'));
        yield* ui['Chats.Archive']({ chatId: 'todos' });
        expect(lines(yield* drawn(ends(1))).at(-1)).toBe('cancelled');
        yield* pressAgents('LetRepliesGo');
        yield* send('Once more');
        const [chat] = yield* seen(() => true);
        expect(chat).toMatchObject({ isArchived: false });
      }),
    ));

  it('comes back with a message that arrives while it is archived, and answers it', () =>
    connect(({ ui, pressAgents, start, send, drawn, seen }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldReplies');
        yield* start('Hello');
        yield* drawn(({ items }) => items.some(({ type }) => type === 'text'));
        yield* pressAgents('LetRepliesGo');
        yield* Effect.all(
          [ui['Chats.Archive']({ chatId: 'todos' }), send('Go on')],
          { concurrency: 'unbounded' },
        );
        expect(
          lines(
            yield* drawn(({ items }) =>
              items.some(
                (item) =>
                  item.type === 'text' && item.text === 'You said: Go on',
              ),
            ),
          ),
        ).toContain('> Go on');
        const [chat] = yield* seen(() => true);
        expect(chat).toMatchObject({ isArchived: false });
      }),
    ));

  it('is archived at once when a message brings it back meanwhile', () =>
    connect(({ ui, pressAgents, start, send, drawn }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldReplies');
        yield* start('Hello');
        yield* drawn(({ items }) => items.some(({ type }) => type === 'text'));
        yield* Effect.all(
          [ui['Chats.Archive']({ chatId: 'todos' }), send('Go on')],
          { concurrency: 'unbounded' },
        ).pipe(Effect.timeout('5 seconds'));
      }),
    ));

  it('takes an answer that is sent again, and says when a stop came before it', () =>
    connect(({ ui, pressAgents, start, send, drawn, is }) =>
      Effect.gen(function* () {
        const requestAt = (at: number) =>
          Effect.map(
            drawn(
              ({ items }) =>
                items.filter(({ type }) => type === 'question').length > at,
            ),
            ({ items }) => {
              const item = items.filter(({ type }) => type === 'question')[at];
              if (item?.type !== 'question') throw new Error('Nothing asked');
              return item.question.request;
            },
          );
        yield* pressAgents('AskFirst');
        yield* start('Paint it');
        yield* is('Waiting');
        const answer = {
          chatId: 'todos',
          request: yield* requestAt(0),
          reply: null,
        };
        yield* ui['Chats.Answer'](answer);
        yield* ui['Chats.Answer'](answer);
        yield* drawn(ends(1));
        yield* pressAgents('AskFirst');
        yield* send('Again');
        yield* is('Waiting');
        const request = yield* requestAt(1);
        const [, late] = yield* Effect.all(
          [
            ui['Chats.Stop']({ chatId: 'todos' }),
            Effect.flip(ui['Chats.Answer']({ ...answer, request })),
          ],
          { concurrency: 'unbounded' },
        );
        expect(late).toMatchObject({
          why: 'The Assistant no longer waited for it.',
        });
      }),
    ));

  it('refuses what cannot be done, and says why', () =>
    connect(({ ui, start, send, drawn }) =>
      Effect.gen(function* () {
        const why = (work: Effect.Effect<unknown, unknown>) =>
          Effect.flip(work);
        expect(yield* why(send('Hello'))).toMatchObject({
          why: 'This chat is not here any more.',
        });
        expect(yield* why(start('  '))).toMatchObject({
          why: 'There is nothing to send.',
        });
        yield* start('Hello');
        yield* drawn(ends(1));
        yield* ui['Agents.Remove']({ agentId: 'claude' });
        expect(yield* why(send('Again'))).toMatchObject({
          why: 'The account of this chat was removed.',
        });
      }),
    ));
});

describe('the settings of a chat', () => {
  it('are its own: they change only when it is asked to, and count from the next message', () =>
    connect(({ ui, start, send, drawn, seen, pressAgents }) =>
      Effect.gen(function* () {
        yield* start('One');
        yield* drawn(ends(1));
        const opus = { ...SONNET, model: 'opus', speed: 'fast' };
        yield* ui['Chats.Change']({ chatId: 'todos', settings: opus });
        expect((yield* seen(() => true))[0]?.settings).toEqual(opus);
        yield* pressAgents('TakeModelAway', {
          account: 'claude',
          model: 'opus',
        });
        yield* send('Two');
        expect(lines(yield* drawn(ends(2))).at(-1)).toBe(
          'failed: There is no model opus.',
        );
      }),
    ));

  it('count from the next message, also one sent while the agent works', () =>
    connect(({ ui, pressAgents, start, send, drawn, settled }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldReplies');
        yield* start('One');
        yield* drawn(({ items }) => items.some(({ type }) => type === 'text'));
        yield* ui['Chats.Change']({
          chatId: 'todos',
          settings: { ...SONNET, model: 'opus' },
        });
        yield* send('Two');
        yield* settled('Both');
        yield* pressAgents('LetRepliesGo');
        expect(lines(yield* drawn(ends(2)))).toEqual([
          '> One',
          'You said: One',
          'completed',
          '> Two',
          'You said: Two',
          'completed',
        ]);
      }),
    ));

  it('count from the next message, also one sent while the agent starts', () =>
    connect(({ ui, pressAgents, start, send, drawn, settled, agentHas }) =>
      Effect.gen(function* () {
        yield* pressAgents('HoldStarts');
        yield* pressAgents('HoldReplies');
        yield* start('One');
        yield* ui['Chats.Change']({
          chatId: 'todos',
          settings: { ...SONNET, model: 'opus' },
        });
        yield* send('Two');
        yield* settled('Both');
        yield* pressAgents('LetStartsGo');
        yield* agentHas('One');
        yield* settled('Started');
        yield* pressAgents('LetRepliesGo');
        expect(lines(yield* drawn(ends(2)))).toEqual([
          '> One',
          'You said: One',
          'completed',
          '> Two',
          'You said: Two',
          'completed',
        ]);
      }),
    ));

  it('are those a message was sent with, also when they changed while it waited', () =>
    connect(({ ui, pressAgents, start, send, drawn, settled }) =>
      Effect.gen(function* () {
        const changeTo = (model: string) =>
          ui['Chats.Change']({
            chatId: 'todos',
            settings: { ...SONNET, model },
          });
        const replies = (text: string) =>
          drawn(
            (chat) => lines(chat).slice(-2).join() === `> ${text},You said: `,
          );
        yield* pressAgents('HoldReplies');
        yield* start('One');
        yield* replies('One');
        yield* changeTo('opus');
        yield* send('Two');
        yield* changeTo('haiku');
        yield* settled('Waits');
        yield* pressAgents('LetRepliesGo');
        yield* pressAgents('HoldReplies');
        yield* replies('Two');
        yield* changeTo('opus');
        yield* send('Three');
        yield* settled('All');
        yield* pressAgents('LetRepliesGo');
        expect(lines(yield* drawn(ends(3))).slice(-5)).toEqual([
          'You said: Two',
          'completed',
          '> Three',
          'You said: Three',
          'completed',
        ]);
      }),
    ));
});

describe('a chat once Connect starts again', () => {
  it('that was cut off halfway rests, and goes on with what was asked and not begun', () =>
    connect(
      ({ drawn, seen }) =>
        Effect.gen(function* () {
          expect(lines(yield* drawn(ends(1)))).toEqual([
            '> And then?',
            'You said: And then?',
            'completed',
          ]);
          expect(yield* seen(() => true)).toMatchObject([
            { title: 'My todos', prompts: [{ text: 'And then?' }] },
          ]);
        }),
      {
        chats: [
          {
            ...STORED,
            session: WORKING,
            prompts: [
              {
                promptId: 'next',
                text: 'And then?',
                files: [],
                at: 2,
              },
            ],
          },
        ],
      },
    ));

  it('is still archived after a restart', () =>
    connect(
      ({ seen }) =>
        Effect.gen(function* () {
          expect(yield* seen(() => true)).toMatchObject([{ isArchived: true }]);
        }),
      { chats: [{ ...STORED, archivedAt: 5 }] },
    ));

  it('is gone for good when it was removed', () =>
    connect(
      ({ ui, seen }) =>
        Effect.gen(function* () {
          expect(yield* seen(() => true)).toEqual([]);
          expect(
            yield* Effect.flip(ui['Chats.Restore']({ chatId: 'todos' })),
          ).toMatchObject({ why: 'This chat is not here any more.' });
        }),
      { chats: [{ ...STORED, removedAt: 5 }] },
    ));
});

describe('a chat on a Computer with a full disk', () => {
  it('is not started, and says why', () =>
    connect(({ pressData, start, seen }) =>
      Effect.gen(function* () {
        yield* seen(() => true);
        yield* pressData('StopKeeping');
        expect(yield* Effect.flip(start('Hello'))).toMatchObject({
          why: 'The disk of this Computer is full',
        });
        expect(yield* seen(() => true)).toEqual([]);
      }),
    ));

  it('is archived once there is room, also after it was refused', () =>
    connect(({ ui, pressData, start, drawn, is, seen }) =>
      Effect.gen(function* () {
        yield* start('Hello');
        yield* drawn(ends(1));
        yield* is('Resting');
        yield* pressData('StopKeeping');
        const archive = ui['Chats.Archive']({ chatId: 'todos' });
        expect(yield* Effect.flip(archive)).toMatchObject({
          why: 'The disk of this Computer is full',
        });
        yield* ui['Chats.Stop']({ chatId: 'todos' });
        yield* pressData('KeepAgain');
        yield* archive;
        const [chat] = yield* seen(() => true);
        expect(chat).toMatchObject({ isArchived: true });
      }),
    ));

  it('stops its agent, says why, and goes on once there is room', () =>
    connect(
      ({ pressData, pressAgents, start, send, seen, drawn }) =>
        Effect.gen(function* () {
          yield* pressAgents('HoldReplies');
          yield* start('Hello');
          yield* drawn(({ items }) =>
            items.some(({ type }) => type === 'text'),
          );
          yield* pressData('StopKeeping');
          yield* pressAgents('LetRepliesGo');
          const [broken] = yield* seen(
            ([chat]) => chat?.problem != null && chat.status === 'Resting',
          );
          expect(broken?.problem).toBe('The disk of this Computer is full');
          yield* pressData('KeepAgain');
          yield* send('Again');
          expect(
            lines(
              yield* drawn(({ items }) =>
                items.some(
                  (item) =>
                    item.type === 'text' && item.text === 'You said: Again',
                ),
              ),
            ),
          ).toContain('> Again');
          const [chat] = yield* seen(([one]) => one?.problem === null);
          expect(chat?.prompts).toMatchObject([{ text: 'Again' }]);
        }),
      {},
    ));
});

describe('a chat with an account that is not Claude', () => {
  it('goes the same way, and uses the Apps', () =>
    connect(({ ui, pressAgents, send, drawn }) =>
      Effect.gen(function* () {
        const { agentId } = yield* ui['Agents.Add']({
          agentId: 'gpt',
          provider: 'openai',
        });
        yield* pressAgents('SignIn', {
          account: 'openai',
          email: 'ada@kestack.dev',
          plan: 'Plus',
        });
        yield* ui['Chats.Start']({
          chatId: 'todos',
          agentId,
          settings: { model: 'openai/gpt', effort: 'low', speed: null },
          without: [],
          promptId: 'one',
          text: 'One',
          files: [],
        });
        yield* drawn(ends(1));
        yield* send('Use local_apps');
        const { items } = yield* drawn(ends(2));
        expect(items.find(({ type }) => type === 'tool')).toMatchObject({
          tool: { kind: 'mcp', server: 'connect', tool: 'local_apps' },
        });
        expect(items.at(-1)).toMatchObject({ status: 'completed' });
      }),
    ));
});

it('a chat can be stopped while a question is open and another prompt waits', () =>
  connect(({ ui, pressAgents, start, send, seen, is }) =>
    Effect.gen(function* () {
      yield* pressAgents('AskFirst');
      yield* start('Paint it');
      yield* is('Waiting');
      yield* ui['Chats.Change']({
        chatId: 'todos',
        settings: { ...SONNET, model: 'opus' },
      });
      yield* send('Two');
      yield* seen((chats) =>
        chats.some(({ prompts }) => prompts.some(({ text }) => text === 'Two')),
      );
      yield* ui['Chats.Stop']({ chatId: 'todos' }).pipe(
        Effect.timeout('2 seconds'),
      );
      yield* is('Resting');
    }),
  ));
