import { Effect, Option, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type {
  ChatFile,
  ChatMessage,
  ChatSeen,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { UploadFiles } from '../services/upload-files/contract/index.ts';
import { connectOnFakeNet } from './connect.ts';
import type { Started } from './connect.ts';

const PICTURE = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  ),
  (one) => one.charCodeAt(0),
);

const pictureCalled = (fileId: string): ChatFile => ({
  fileId,
  name: `${fileId}.png`,
  mediaType: 'image/png',
  bytes: PICTURE.length,
});

const promptWithFile = (text: string, path: string) =>
  `${text === '' ? '' : `${text}\n\n`}Files I added to this message, on this computer:\n- ${path}`;

const pathIn = (chatId: string, { fileId, name }: ChatFile) =>
  `/Users/ada/Library/Application Support/connect/uploads/chats/${chatId}/${fileId}/${name}`;

const using = ({ ui, uploads }: Started) => {
  const upload = (file: ChatFile) =>
    Effect.gen(function* () {
      yield* uploads['Uploads.Open'](file);
      return yield* uploads['Uploads.Part']({
        fileId: file.fileId,
        at: 0,
        data: PICTURE,
      });
    });
  const start = (
    agentId: string,
    text: string,
    files: ReadonlyArray<ChatFile>,
  ) =>
    ui['Chats.Start']({
      chatId: 'todos',
      agentId,
      settings: {
        model: agentId === 'openai' ? 'openai/gpt' : null,
        effort: null,
        speed: null,
      },
      without: [],
      promptId: 'first',
      text,
      files,
    });
  const send = (
    promptId: string,
    text: string,
    files: ReadonlyArray<ChatFile>,
  ) => ui['Chats.Send']({ chatId: 'todos', promptId, text, files });
  const messagesUntil = (test: (all: ReadonlyArray<ChatMessage>) => boolean) =>
    ui['Chats.Messages']({ chatId: 'todos', after: null }).pipe(
      Stream.scan(
        (): ReadonlyArray<ChatMessage> => [],
        (before, more) => [...before, ...more],
      ),
      Stream.filter(test),
      Stream.runHead,
      Effect.map(Option.getOrThrow),
      Effect.timeout('3 seconds'),
    );
  const ended = (count: number) =>
    messagesUntil(
      (all) =>
        all.flatMap(({ message }) =>
          message.parts.filter(({ type }) => type === 'end'),
        ).length === count,
    );
  const seen = (test: (chat: ChatSeen | undefined) => boolean) =>
    ui['Chats.Watch']().pipe(
      Stream.map(([chat]) => chat),
      Stream.filter(test),
      Stream.runHead,
      Effect.map(Option.getOrThrow),
      Effect.timeout('3 seconds'),
    );
  return { upload, start, send, ended, messagesUntil, seen };
};

const connect = (
  test: (
    started: Started & ReturnType<typeof using>,
  ) => Effect.Effect<unknown, unknown>,
) =>
  Effect.runPromise(
    connectOnFakeNet({ apps: [] }, (started) =>
      Effect.gen(function* () {
        yield* started.ui['Agents.Add']({
          agentId: 'openai',
          provider: 'openai',
        });
        yield* started.pressAgents('SignIn', {
          account: 'openai',
          email: 'ada@kestack.dev',
          plan: 'Plus',
        });
        yield* test({ ...started, ...using(started) });
      }),
    ),
  );

const promptsIn = (all: ReadonlyArray<ChatMessage>) =>
  all.flatMap(({ promptId, files, message }) =>
    message.parts.flatMap((part) =>
      part.type === 'prompt'
        ? [{ promptId, text: part.text, images: part.images, files }]
        : [],
    ),
  );

describe.each(['claude', 'openai'])('files sent to %s', (agentId) => {
  it('reach the agent by their paths and as pictures, and the chat shows only what was typed', () =>
    connect(({ upload, start, send, ended, agentHas }) =>
      Effect.gen(function* () {
        const one = pictureCalled('one');
        const two = pictureCalled('two');
        yield* upload(one);
        yield* start(agentId, 'What is this?', [one]);
        yield* agentHas(
          promptWithFile('What is this?', pathIn('todos', one)),
          1,
        );
        yield* ended(1);
        yield* upload(two);
        yield* send('second', '', [two]);
        yield* agentHas(promptWithFile('', pathIn('todos', two)), 2);
        expect(promptsIn(yield* ended(2))).toEqual([
          {
            promptId: 'first',
            text: 'What is this?',
            images: [],
            files: [one],
          },
          { promptId: 'second', text: '', images: [], files: [two] },
        ]);
      }),
    ));

  it('reach it while it replies, too', () =>
    connect(({ upload, start, send, agentHas, pressAgents, messagesUntil }) =>
      Effect.gen(function* () {
        const one = pictureCalled('one');
        yield* pressAgents('HoldReplies');
        yield* start(agentId, 'Write a story', []);
        yield* messagesUntil((all) => promptsIn(all).length === 1);
        yield* upload(one);
        yield* send('second', 'About this', [one]);
        yield* agentHas(promptWithFile('About this', pathIn('todos', one)), 1);
        yield* pressAgents('LetRepliesGo');
        const all = yield* messagesUntil((all) => promptsIn(all).length === 2);
        expect(promptsIn(all)[1]).toEqual({
          promptId: 'second',
          text: 'About this',
          images: [],
          files: [one],
        });
      }),
    ));
});

describe('a message with files', () => {
  it('names a new chat after its first file when nothing was typed', () =>
    connect(({ upload, start, seen }) =>
      Effect.gen(function* () {
        const one = pictureCalled('garden');
        yield* upload(one);
        yield* start('claude', '', [one]);
        expect((yield* seen((chat) => chat !== undefined))?.title).toBe(
          'garden.png',
        );
      }),
    ));

  it('is refused while a file is on its way, and taken twice once it is there', () =>
    connect(({ uploads, upload, start, ended }) =>
      Effect.gen(function* () {
        const one = pictureCalled('one');
        yield* uploads['Uploads.Open'](one);
        expect(
          yield* Effect.flip(start('claude', 'Look', [one])),
        ).toMatchObject({
          why: expect.stringContaining('“one.png” has not fully arrived'),
        });
        yield* upload(one);
        yield* start('claude', 'Look', [one]);
        yield* start('claude', 'Look', [one]);
        expect(promptsIn(yield* ended(1))).toHaveLength(1);
      }),
    ));

  it('can be sent again when the disk could not keep it', () =>
    connect(({ upload, start, send, ended, pressData }) =>
      Effect.gen(function* () {
        const one = pictureCalled('one');
        yield* start('claude', 'Hello', []);
        yield* ended(1);
        yield* upload(one);
        yield* pressData('StopKeeping');
        yield* Effect.flip(send('second', 'Look', [one]));
        yield* pressData('KeepAgain');
        yield* send('second', 'Look', [one]);
        expect(promptsIn(yield* ended(2)).at(-1)?.files).toEqual([one]);
      }),
    ));

  it('has an address for each file', () =>
    connect(({ ui, upload, start }) =>
      Effect.gen(function* () {
        const one = pictureCalled('one');
        yield* upload(one);
        yield* start('claude', 'Look', [one]);
        const [link] = yield* ui['Chats.Links']({
          chatId: 'todos',
          of: ['one'],
        });
        expect(link).toMatchObject({ name: 'one.png', mediaType: 'image/png' });
        const shown = yield* Effect.promise(
          async () =>
            new Uint8Array(
              await (await fetch(link?.address ?? '')).arrayBuffer(),
            ),
        );
        expect(shown).toEqual(PICTURE);
      }),
    ));
});

describe('the files of a chat', () => {
  const sentIn = (chatId: string) =>
    Effect.gen(function* () {
      const files = yield* UploadFiles;
      const file = pictureCalled(chatId);
      yield* files.open(file);
      yield* files.add({ fileId: chatId, at: 0, data: PICTURE });
      yield* files.moveToChat(chatId, [file]);
    });
  const chat = (chatId: string, removedAt: number | null) => ({
    chatId,
    list: 'all' as const,
    title: chatId,
    agentId: 'claude',
    settings: { model: null, effort: null, speed: null },
    without: [],
    startedAt: 1,
    saidAt: 1,
    removedAt,
    prompts: [],
    begun: null,
    session: null,
    problem: null,
  });

  it('are deleted with it, once it can not be put back any more', () =>
    Effect.runPromise(
      connectOnFakeNet(
        {
          apps: [],
          chats: [
            chat('stays', null),
            chat('removed', 5),
            chat('scheduled', 5),
          ],
          schedules: [
            {
              scheduleId: 'daily',
              list: 'all',
              chatId: 'scheduled',
              what: 'Look',
              when: { _tag: 'Weekly', days: ['Monday'], time: '09:00' },
              isOn: true,
              nextAt: Number.MAX_SAFE_INTEGER,
              addedAt: 1,
              removedAt: null,
            },
          ],
          before: Effect.forEach(
            ['stays', 'removed', 'scheduled'],
            sentIn,
          ).pipe(Effect.asVoid),
        },
        ({ ui }) =>
          Effect.gen(function* () {
            yield* Stream.runHead(ui['Chats.Watch']());
            const isThere = (chatId: string) =>
              Effect.map(
                ui['Chats.Links']({ chatId, of: [chatId] }),
                ([link]) => link !== null,
              );
            expect(yield* isThere('stays')).toBe(true);
            expect(yield* isThere('removed')).toBe(false);
            expect(yield* isThere('scheduled')).toBe(false);
            yield* ui['Chats.Remove']({ chatId: 'stays' });
            expect(yield* isThere('stays')).toBe(true);
          }),
      ),
    ));
});

describe('an upload', () => {
  it('says what arrived when a part comes too early, and is gone once removed', () =>
    connect(({ uploads, upload }) =>
      Effect.gen(function* () {
        const one = { ...pictureCalled('one'), bytes: PICTURE.length * 3 };
        expect(yield* upload(one)).toEqual({ arrived: PICTURE.length });
        const early = uploads['Uploads.Part']({
          fileId: 'one',
          at: PICTURE.length * 2,
          data: PICTURE,
        });
        expect(yield* Effect.flip(early)).toMatchObject({
          _tag: 'NotNext',
          arrived: PICTURE.length,
        });
        yield* uploads['Uploads.Remove']({ fileId: 'one' });
        expect(yield* uploads['Uploads.Open'](one)).toEqual({ arrived: 0 });
      }),
    ));
});
