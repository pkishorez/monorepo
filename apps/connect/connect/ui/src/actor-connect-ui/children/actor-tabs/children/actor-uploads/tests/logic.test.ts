import { Effect, Fiber } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import type {
  ChatSeen,
  FileToSend,
  MessageToSend,
} from '../../../../../../replica/index.ts';
import {
  AskRefused,
  ConnectServerUnreachable,
  PartNotNext,
} from '../../../../../../services/connect-server/contract/index.ts';
import { chat, file, message } from '../../../tests/device.ts';
import { sendFile } from '../effects/index.ts';
import { toGiveBack, toPrepare, toSend, toUpload } from '../shared/index.ts';

const MIB = 1024 ** 2;

const PROBLEM = {
  fix: 'TryAgain',
  why: 'The disk of this Computer is full',
} as const;

const now = (
  files: ReadonlyArray<FileToSend> | null,
  messages: ReadonlyArray<MessageToSend> = [],
  status: 'Online' | 'Offline' = 'Online',
  {
    chats = [chat('a-chat'), chat('another')],
    sent = [],
  }: {
    readonly chats?: ReadonlyArray<ChatSeen> | null;
    readonly sent?: ReadonlyArray<string>;
  } = {},
) =>
  ({
    props: {
      account: { id: 'ada' },
      computer: {
        computerId: 'ada-mini',
        serverSha256: 'connect-1',
        status:
          status === 'Online'
            ? { _tag: status, address: 'https://ada-mini.test', key: 'one' }
            : { _tag: status },
      },
      connections: {
        connectServer: 'connect-1',
        computers: {
          'ada-mini': { link: status, seen: { apps: [], leftBehind: [] } },
        },
      },
    },
    data: {
      files: {
        value:
          files === null
            ? { _tag: 'Pending' }
            : { _tag: 'Success', value: files },
      },
      messages: { value: { _tag: 'Success', value: messages } },
      chats: {
        value:
          chats === null
            ? { _tag: 'Pending' }
            : { _tag: 'Success', value: chats },
      },
      sent: {
        value: sent.map((chatId) => ({ status: 'failed', args: { chatId } })),
      },
    },
  }) as unknown as Parameters<typeof toUpload>[0];

describe('which message goes next', () => {
  const there = file('there', { isThere: true });
  const coming = file('coming');
  it.each([
    ['one whose files are there', [there], [message('a', ['there'])], ['a']],
    ['none while a file is on its way', [coming], [message('a', ['coming'])]],
    [
      'none while one of two is on its way',
      [there, coming],
      [message('a', ['there', 'coming'])],
    ],
    [
      'none while its file failed',
      [file('a', { problem: PROBLEM })],
      [message('a', ['a'])],
    ],
    [
      'none behind one that waits in the same chat',
      [coming],
      [message('a', ['coming']), message('b', [])],
    ],
    [
      'the one of another chat',
      [coming],
      [message('a', ['coming']), message('b', [], { chatId: 'another' })],
      ['b'],
    ],
    [
      'one at a time of a chat',
      [there],
      [message('a', ['there']), message('b', [])],
      ['a'],
    ],
    [
      'the one behind a message that is taken back, never that one',
      [there],
      [message('a', ['there'], { isTakenBack: true }), message('b', [])],
      ['b'],
    ],
    ['none before the files are read', null, [message('a', ['there'])]],
    ['none while a file is not known', [], [message('a', ['gone'])]],
    ['none in a chat that is gone', [], [message('a', [], { chatId: 'gone' })]],
  ] as const)('is %s', (_, files, messages, sent: ReadonlyArray<string> = []) =>
    expect(toSend(now(files, messages))).toEqual(sent),
  );
});

describe('which message is given back', () => {
  const start = {
    agentId: 'claude',
    settings: { model: null, effort: null, speed: null },
    without: [],
  };
  it.each([
    ['one whose chat is gone', { chats: [] }, {}, ['a']],
    ['none while its chat is there', {}, {}],
    ['none before the chats are read', { chats: null }, {}],
    ['none that starts its chat', { chats: [] }, { start }],
    [
      'none behind the refused start of its chat, until that is discarded',
      { chats: [], sent: ['a-chat'] },
      {},
    ],
  ] as const)('is %s', (_, seen, is, back: ReadonlyArray<string> = []) =>
    expect(toGiveBack(now([], [message('a', [], is)], 'Online', seen))).toEqual(
      back,
    ),
  );
});

describe('which files go next', () => {
  it('is three at once, those that are there and that failed left out', () => {
    const files = [
      file('there', { isThere: true }),
      file('failed', { problem: PROBLEM }),
      ...['a', 'b', 'c', 'd'].map((fileId) => file(fileId)),
    ];
    expect(toUpload(now(files))).toEqual(['a', 'b', 'c']);
  });

  it('is none while the Computer is away, which still makes them ready', () => {
    const files = [file('ready'), file('new', { isReady: false })];
    expect(toUpload(now(files, [], 'Offline'))).toEqual([]);
    expect(toPrepare(now(files, [], 'Offline'))).toEqual(['new']);
    expect(toUpload(now(files))).toEqual(['ready']);
  });
});

const bytesOf = (size: number) =>
  new Blob([Uint8Array.from({ length: size }, (_, at) => (at / 1000) % 256)]);

const aComputer = (arrived = 0) => {
  const kept: Array<Uint8Array> = [];
  const computer = {
    arrived,
    opened: [] as Array<number>,
    fails: [] as Array<
      PartNotNext | ConnectServerUnreachable | AskRefused | null
    >,
    bytes: () => new Blob(kept as Array<Uint8Array<ArrayBuffer>>),
  };
  const uploads = {
    open: () =>
      Effect.sync(() => {
        computer.opened.push(computer.arrived);
        return computer.arrived;
      }),
    part: (_: unknown, { at, data }: { at: number; data: Uint8Array }) =>
      Effect.suspend(() => {
        const failure = computer.fails.shift() ?? null;
        if (failure !== null) return Effect.fail(failure);
        if (at !== computer.arrived)
          return Effect.fail(new PartNotNext({ arrived: computer.arrived }));
        kept.push(data);
        computer.arrived += data.length;
        return Effect.succeed(computer.arrived);
      }),
  };
  return { computer, uploads };
};

const sending = (
  { uploads }: ReturnType<typeof aComputer>,
  bytes: Blob,
  seen: Array<number> = [],
) =>
  sendFile(
    {
      uploads,
      at: Effect.succeed({ address: 'https://ada-mini.test', key: 'one' }),
      arrived: (so) => Effect.sync(() => void seen.push(so)),
    },
    { fileId: 'a', name: 'a', mediaType: '', bytes: bytes.size },
    bytes,
  );

const sameBytes = async (one: Blob, other: Blob) =>
  Buffer.from(await one.arrayBuffer()).equals(
    Buffer.from(await other.arrayBuffer()),
  );

describe('a file on its way', () => {
  const bytes = bytesOf(2.5 * MIB);

  it('arrives whole, and says how far it is', async () => {
    const to = aComputer();
    const seen: Array<number> = [];
    await Effect.runPromise(sending(to, bytes, seen));
    expect(seen).toEqual([0, MIB, 2 * MIB, 2.5 * MIB]);
    expect(await sameBytes(to.computer.bytes(), bytes)).toBe(true);
  });

  it('goes on from what has arrived', async () => {
    const to = aComputer(MIB + 7);
    await Effect.runPromise(sending(to, bytes));
    expect(await sameBytes(to.computer.bytes(), bytes.slice(MIB + 7))).toBe(
      true,
    );
  });

  it.each([
    ['the connection is lost', new ConnectServerUnreachable({ message: '' })],
    ['a part is not the next', new PartNotNext({ arrived: 0 })],
  ])(
    'asks again what has arrived after a moment, when %s',
    async (_, failure) => {
      const to = aComputer();
      to.computer.fails = [null, failure];
      await Effect.runPromise(
        Effect.gen(function* () {
          const upload = yield* Effect.forkChild(sending(to, bytes), {
            startImmediately: true,
          });
          yield* Effect.promise(() =>
            expect.poll(() => to.computer.fails).toEqual([]),
          );
          yield* TestClock.adjust('500 millis');
          expect(to.computer.opened).toEqual([0]);
          yield* TestClock.adjust('500 millis');
          yield* Fiber.join(upload);
        }).pipe(Effect.provide(TestClock.layer())),
      );
      expect(to.computer.opened).toEqual([0, MIB]);
      expect(await sameBytes(to.computer.bytes(), bytes)).toBe(true);
    },
  );

  it('stops when the Computer refuses it', async () => {
    const to = aComputer();
    to.computer.fails = [new AskRefused({ message: PROBLEM.why })];
    const failure = await Effect.runPromise(Effect.flip(sending(to, bytes)));
    expect(failure).toMatchObject({ message: PROBLEM.why });
    expect(to.computer.opened).toEqual([0]);
  });
});
