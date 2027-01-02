import { Effect, Schedule } from 'effect';
import { expect, it } from 'vitest';
import { macbook } from '../fakes/index.ts';
import { Cloud } from '../services/cloud/contract/index.ts';
import { ConnectServer } from '../services/connect-server/contract/index.ts';
import { layer } from '../world.ts';

it('uploads a file to a Computer, and shows what is there', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const { computers } = yield* Cloud;
      const { uploads, chats } = yield* ConnectServer;
      const at = yield* computers.get.pipe(
        Effect.map((all) => all.find(({ name }) => name === macbook.name)),
        Effect.flatMap((found) =>
          found?.status._tag === 'Online'
            ? Effect.succeed(found.status)
            : Effect.fail('not online yet'),
        ),
        Effect.retry(Schedule.spaced('50 millis')),
      );
      const file = { fileId: 'a', name: 'a.txt', mediaType: '', bytes: 4 };
      const data = new Uint8Array([1, 2]);
      const part = { fileId: 'a', data };
      expect(yield* uploads.open(at, file)).toBe(0);
      expect(yield* uploads.part(at, { ...part, at: 0 })).toBe(2);
      expect(
        yield* Effect.flip(
          uploads.part(at, { ...part, at: 3, data: data.slice(1) }),
        ),
      ).toMatchObject({ _tag: 'PartNotNext', arrived: 2 });
      yield* uploads.remove(at, 'a');
      expect(
        yield* Effect.flip(uploads.part(at, { ...part, at: 0 })),
      ).toMatchObject({ _tag: 'AskRefused' });
      const [film, gone] = yield* chats.links(at, 'todos', [
        '~/Movies/waves.mp4',
        '~/gone',
      ]);
      expect(gone).toBeNull();
      const shown = yield* Effect.promise(() =>
        fetch(new URL(film?.address ?? '', at.address)),
      );
      expect(shown.headers.get('content-type')).toBe('video/mp4');
    }).pipe(Effect.provide(layer)),
  ));
