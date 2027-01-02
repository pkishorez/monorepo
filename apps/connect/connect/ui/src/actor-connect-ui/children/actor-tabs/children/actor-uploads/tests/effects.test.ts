import { Effect, Fiber } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it, vi } from 'vitest';
import {
  BytesToSend,
  FilesToSend,
  filesToSend,
  MessagesToSend,
  messagesToSend,
} from '../../../../../../replica/index.ts';
import type {
  FileToSend,
  MessageToSend,
} from '../../../../../../replica/index.ts';
import { foundAgain, sentMessages } from '../../../shared/index.ts';
import {
  AT,
  file,
  message,
  onDevice,
  selfHere,
} from '../../../tests/device.ts';
import { giveBack, send, tidyUp, upload } from '../effects/index.ts';

const keeps = ({
  files = [],
  messages = [],
  bytes = {},
}: {
  readonly files?: ReadonlyArray<FileToSend>;
  readonly messages?: ReadonlyArray<MessageToSend>;
  readonly bytes?: Readonly<Record<string, string>>;
}) =>
  Effect.gen(function* () {
    yield* FilesToSend.effect.upsert(AT, files);
    yield* MessagesToSend.effect.upsert(AT, messages);
    yield* BytesToSend.effect.upsert(
      AT,
      Object.entries(bytes).map(([fileId, text]) => ({
        fileId,
        bytes: new Blob([text]),
      })),
    );
  });

const takes = {
  open: () => Effect.succeed(0),
  part: (_: unknown, { at, data }: { at: number; data: Uint8Array }) =>
    Effect.succeed(at + data.length),
};

const uploaded = (
  row: FileToSend,
  bytes: string,
  broken: Parameters<typeof onDevice>[1] = {},
) =>
  onDevice(
    Effect.gen(function* () {
      yield* keeps({ files: [row], bytes: { [row.fileId]: bytes } });
      yield* upload(selfHere(), row.fileId);
      return (yield* filesToSend(AT))[0];
    }),
    { uploads: takes, ...broken },
  );

describe('an upload', () => {
  it('sends nothing of a picture whose JPEG was not kept, and asks for it anew', async () => {
    const photo = file('photo', { mediaType: 'image/jpeg', modified: null });
    const opened: Array<string> = [];
    const row = await uploaded(photo, 'the HEIC it was made of', {
      uploads: {
        ...takes,
        open: (_, { fileId }) =>
          Effect.sync(() => {
            opened.push(fileId);
            return 0;
          }),
      },
    });
    expect(opened).toEqual([]);
    expect(row).toMatchObject({
      isThere: false,
      problem: { fix: 'AddAgain' },
    });
  });

  it('arrives also when how far it is can’t be saved', async () => {
    const row = await uploaded(file('a'), 'four', {
      writes: (table) => table === 'upload-progress',
    });
    expect(row).toMatchObject({ isThere: true, problem: null });
  });

  it('ends with a problem when it can’t be saved that it is there', async () => {
    const row = await uploaded(file('a', { picture: 'large' }), 'four', {
      writes: (table, rows) =>
        table === 'files-to-send' &&
        rows.some((one) => JSON.stringify(one).includes('"isThere":true')),
    });
    expect(row).toMatchObject({
      isThere: false,
      problem: { fix: 'TryAgain' },
    });
  });
});

it('is there once the device has room again, when it could save nothing at all', async () => {
  let isFull = false;
  const refused: Array<string> = [];
  const row = await onDevice(
    Effect.gen(function* () {
      yield* keeps({ files: [file('a')], bytes: { a: 'four' } });
      isFull = true;
      const going = yield* Effect.forkChild(upload(selfHere(), 'a'));
      yield* Effect.promise(() =>
        vi.waitFor(() =>
          expect(refused.filter((table) => table === 'files-to-send')).toEqual([
            'files-to-send',
            'files-to-send',
          ]),
        ),
      );
      isFull = false;
      yield* TestClock.adjust('1 minute');
      yield* Fiber.join(going);
      return (yield* filesToSend(AT))[0];
    }).pipe(Effect.provide(TestClock.layer())),
    {
      uploads: takes,
      writes: (table) => {
        if (isFull) refused.push(table);
        return isFull;
      },
    },
  );
  expect(row).toMatchObject({ isThere: true, problem: null });
});

describe('a message whose files are there', () => {
  const there = file('a', { promptId: 'first', isThere: true });

  const sent = (arrived: number) =>
    onDevice(
      Effect.gen(function* () {
        yield* keeps({ files: [there], messages: [message('first', ['a'])] });
        yield* send(selfHere(), 'first');
        return {
          waiting: (yield* messagesToSend(AT)).map(({ promptId }) => promptId),
          sent: (yield* sentMessages).map(({ promptId }) => promptId),
          isThere: (yield* filesToSend(AT))[0]?.isThere,
        };
      }),
      { uploads: { open: () => Effect.succeed(arrived) } },
    );

  it('is handed over', async () => {
    expect(await sent(4)).toEqual({
      waiting: [],
      sent: ['first'],
      isThere: true,
    });
  });

  it('goes on waiting, and uploads again, when the Computer has deleted one', async () => {
    expect(await sent(0)).toEqual({
      waiting: ['first'],
      sent: [],
      isThere: false,
    });
  });
});

describe('tidying up', () => {
  const tidied = (broken: Parameters<typeof onDevice>[1] = {}) =>
    onDevice(
      Effect.gen(function* () {
        yield* keeps({
          files: [
            file('waits', { promptId: 'first' }),
            file('sent', { promptId: 'before' }),
            file('written'),
            file('left', { place: 'another-chat' }),
          ],
          messages: [message('first', ['waits'])],
        });
        yield* tidyUp(selfHere());
        return (yield* filesToSend(AT)).map(({ fileId }) => fileId).toSorted();
      }),
      broken,
    );

  it('removes the files that are sent, and those of a chat that is gone', async () => {
    expect(await tidied()).toEqual(['waits', 'written']);
  });

  it('removes nothing when it can’t read what waits', async () => {
    const reads = (table: string) => table === 'messages-to-send';
    expect(await tidied({ reads })).toHaveLength(4);
  });
});

it('gives back what waits in a chat that is gone', () =>
  onDevice(
    Effect.gen(function* () {
      yield* keeps({ messages: [message('a', [], { chatId: 'gone' })] });
      yield* giveBack(selfHere(), 'a');
      expect(yield* messagesToSend(AT)).toMatchObject([{ isTakenBack: true }]);
    }),
  ));

it('goes on with the same file when it is chosen again, and from zero with a newer one', () =>
  onDevice(
    Effect.gen(function* () {
      const lost = file('a', {
        promptId: 'first',
        problem: { fix: 'ChooseAgain', why: '' },
      });
      yield* keeps({ files: [lost], messages: [message('first', ['a'])] });
      const chosen = (lastModified: number) =>
        new File(['four'], 'a', { lastModified });
      yield* foundAgain(AT, lost, chosen(1));
      expect(yield* filesToSend(AT)).toMatchObject([
        { fileId: 'a', problem: null },
      ]);
      yield* foundAgain(AT, lost, chosen(2));
      const [newer, ...others] = yield* filesToSend(AT);
      expect(others).toEqual([]);
      expect(newer?.fileId).not.toBe('a');
      expect((yield* messagesToSend(AT))[0]?.files).toMatchObject([
        { fileId: newer?.fileId },
      ]);
    }),
  ));
