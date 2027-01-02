import { Effect, Layer } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { AssistantData } from '../../assistant-data/contract/index.ts';
import { assistantData } from '../../assistant-data/fake/index.ts';
import { Disk } from '../../disk/contract/index.ts';
import { disk } from '../../disk/fake/index.ts';
import { folders } from '../../folders/fake/index.ts';
import { UploadFiles } from '../../upload-files/contract/index.ts';
import { uploadFiles } from '../../upload-files/fake/index.ts';
import { ShownFiles } from '../contract/index.ts';
import { shownFiles } from '../fake/index.ts';
import { signedShownFilesLayer } from '../real/index.ts';

const HOUR = 3_600_000;

const PIXEL =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const text = (said: string) => new TextEncoder().encode(said);

const others = [folders, disk, assistantData, uploadFiles] as const;

type Needed = AssistantData | Disk | ShownFiles | UploadFiles;

const fakeWorld = FakeWorld.make([...others, shownFiles]);

const realLayer = signedShownFilesLayer.pipe(
  Layer.provideMerge(FakeWorld.make([...others]).layer),
);

const using =
  (layer: Layer.Layer<Needed>) =>
  <A, E>(use: Effect.Effect<A, E, Needed>) =>
    Effect.runPromise(
      use.pipe(Effect.provide(layer), Effect.provide(TestClock.layer())),
    );

const keepsTheContract = (run: ReturnType<typeof using>) => {
  it('finds a file by any way a reply writes its path', () =>
    run(
      Effect.gen(function* () {
        const { append } = yield* Disk;
        yield* append('/Users/ada/a b%.txt', text('percent'));
        yield* append('/Users/ada/x.constructor', text('odd'));
        yield* append('/Users/ada/x.__proto__', text('odd'));
        const { links } = yield* ShownFiles;
        const garden = [
          '/Users/ada/Pictures/garden.png',
          '~/Pictures/garden.png',
          'Pictures/garden.png',
          './Pictures/../Pictures/garden.png',
          'file:///Users/ada/Pictures/garden.png',
          'file://localhost/Users/ada/Pictures/garden.png',
          '/Users/ada/Pictures/garden%2Epng',
          '~/Pictures/garden.png:12:3',
        ];
        for (const found of yield* links('todos', garden))
          expect(found).toMatchObject({
            name: expect.stringMatching(/^garden(\.|%2E)png$/),
            mediaType: 'image/png',
          });
        expect(yield* links('todos', ['/Users/ada/a b%.txt'])).toMatchObject([
          { name: 'a b%.txt', mediaType: 'text/plain', bytes: 7 },
        ]);
        expect(
          yield* links('todos', ['~/x.constructor', '~/x.__proto__']),
        ).toMatchObject([
          { mediaType: 'application/octet-stream' },
          { mediaType: 'application/octet-stream' },
        ]);
      }),
    ));

  it('gives null, in its place, for what cannot be shown', () =>
    run(
      Effect.gen(function* () {
        const { links } = yield* ShownFiles;
        const found = yield* links('todos', [
          '/gone.png',
          '',
          '~/Pictures/garden.png',
          '/Users/ada/Pictures',
          'https://example.com/a.png',
          'file://elsewhere/Users/ada/Pictures/garden.png',
          'picture:000000000001/0',
          '/Users/ada/Pictures/garden.png\0.txt',
        ]);
        expect(found.map((link) => link !== null)).toEqual([
          false,
          false,
          true,
          false,
          false,
          false,
          false,
          false,
        ]);
      }),
    ));

  it('finds what was attached in its own chat alone', () =>
    run(
      Effect.gen(function* () {
        const files = yield* UploadFiles;
        const page = {
          fileId: 'page',
          name: 'Page.html',
          mediaType: 'image/png',
          bytes: 4,
        };
        yield* files.open(page);
        yield* files.add({ fileId: 'page', at: 0, data: text('<b/>') });
        yield* files.moveToChat('todos', [page]);
        const { links } = yield* ShownFiles;
        expect(yield* links('todos', ['page'])).toMatchObject([
          { name: 'Page.html', mediaType: 'text/html', bytes: 4 },
        ]);
        expect(yield* links('other', ['page'])).toEqual([null]);
      }),
    ));

  it('finds a picture a tool gave back, in its own chat alone', () =>
    run(
      Effect.gen(function* () {
        const { say } = yield* AssistantData;
        yield* say(
          'todos',
          {
            type: 'record',
            session: 'one',
            run: 'run-1',
            at: 1,
            harness: 'claude',
            version: null,
            data: {
              type: 'prompted',
              prompt: 'Look',
              images: [{ mediaType: 'image/png', data: PIXEL }],
            },
          },
          null,
        );
        const { links } = yield* ShownFiles;
        const of = ['picture:000000000001/0', 'picture:000000000001/1'];
        expect(yield* links('todos', of)).toMatchObject([
          { mediaType: 'image/png', bytes: atob(PIXEL).length },
          null,
        ]);
        expect(yield* links('other', of)).toEqual([null, null]);
      }),
    ));

  it('says when an address ends, and gives the same one for a while', () =>
    run(
      Effect.gen(function* () {
        yield* TestClock.setTime(100.2 * HOUR);
        const { links } = yield* ShownFiles;
        const of = ['~/Movies/waves.mp4'];
        const [first] = yield* links('todos', of);
        expect(first?.until).toBe(113 * HOUR);
        yield* TestClock.adjust(HOUR / 2);
        expect(yield* links('todos', of)).toEqual([first]);
      }),
    ));
};

describe('fake', () => {
  keepsTheContract(using(fakeWorld.layer));

  it('gives an address a page can show with no server', () =>
    using(fakeWorld.layer)(
      Effect.gen(function* () {
        const { links } = yield* ShownFiles;
        const [film] = yield* links('todos', ['~/Movies/waves.mp4']);
        const shown = yield* Effect.promise(async () =>
          (await fetch(film?.address ?? '')).blob(),
        );
        expect([shown.type, shown.size]).toEqual(['video/mp4', film?.bytes]);
      }),
    ));
});

describe('real', () => {
  const run = using(realLayer);
  keepsTheContract(run);

  const tokenFor = (of: string) =>
    Effect.gen(function* () {
      const { links } = yield* ShownFiles;
      const [link] = yield* links('todos', [of]);
      return link?.address.replace('/files/', '') ?? '';
    });

  it('opens its own address, until it ends', () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* ShownFiles;
        const token = yield* tokenFor('~/Movies/waves.mp4');
        expect((yield* open(token))?.name).toBe('waves.mp4');
        yield* TestClock.adjust(12 * HOUR);
        expect((yield* open(token))?.name).toBe('waves.mp4');
        yield* TestClock.adjust(HOUR);
        expect(yield* open(token)).toBeNull();
      }),
    ));

  it('opens nothing else: another path, another end, another secret, or no address at all', () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* ShownFiles;
        const token = yield* tokenFor('~/Movies/waves.mp4');
        const [said = '', mac = ''] = token.split('.');
        const saying = (change: (said: string) => string) =>
          Buffer.from(
            change(Buffer.from(said, 'base64url').toString()),
          ).toString('base64url');
        const elsewhere = yield* Effect.promise(() =>
          using(realLayer)(tokenFor('~/Movies/waves.mp4')),
        );
        for (const wrong of [
          '',
          '.',
          said,
          `${said}.`,
          `.${mac}`,
          `${said}.${'A'.repeat(mac.length)}`,
          `${said}.${mac.slice(0, -4)}`,
          `${saying((text) => text.replace('waves.mp4', 'other.mp4'))}.${mac}`,
          `${saying((text) => text.replace(/"until":\d+/, '"until":9e15'))}.${mac}`,
          elsewhere,
          '%00%ff',
        ])
          expect(yield* open(wrong)).toBeNull();
      }),
    ));

  it('opens nothing once the file is gone', () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* ShownFiles;
        const token = yield* tokenFor('~/Documents/lease.pdf');
        yield* (yield* Disk).remove('/Users/ada/Documents/lease.pdf');
        expect(yield* open(token)).toBeNull();
      }),
    ));
});
