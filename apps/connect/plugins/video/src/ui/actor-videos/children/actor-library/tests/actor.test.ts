import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { handle, run } from '@kestack/connect-plugin/testing';
import { fakeServer, fakeServerWith } from '../../../../../server/fake.ts';
import { listed, mountVideo, rowsOf, videoWith } from '../../../tests/world.ts';

const openOn = (server: unknown) =>
  Effect.gen(function* () {
    const mounted = yield* mountVideo(server);
    const list = yield* listed(mounted);
    const setup = yield* handle(() => list.children.setup[0]);
    return { mounted, list, setup };
  });

const readyOf = (
  rows: ReadonlyArray<{ id: string; status: { _tag: string } }>,
) => rows.some(({ id, status }) => id === 'ready' && status._tag === 'Done');

describe('Library', () => {
  it(
    'adds a video from a link and opens it on top of the list',
    () =>
      run(
        Effect.gen(function* () {
          const { mounted, list } = yield* openOn(fakeServer);
          yield* list.until(({ data }: any) =>
            readyOf(rowsOf(data.setups.value)),
          );
          list.send({ _tag: 'NewVideoOpened' });
          yield* list.until(({ model }: any) => model.adding);
          const sheet = yield* handle(() => list.children.newVideo);
          sheet.send({ _tag: 'LinkChanged', link: 'not a link' });
          sheet.send({ _tag: 'CreateAsked' });
          const wrong = yield* sheet.until(
            ({ model }: any) => model.problem !== null,
          );
          expect(wrong.model.problem).toBe('That isn’t a YouTube link.');

          sheet.send({
            _tag: 'LinkChanged',
            link: 'https://youtu.be/dQw4w9WgXcQ',
          });
          sheet.send({ _tag: 'StrengthPicked', strength: 'heavy' });
          sheet.send({ _tag: 'CreateAsked' });
          const screen = yield* videoWith(mounted, 'dQw4w9WgXcQ');
          expect(screen.model).toMatchObject({
            key: 'ada/default',
            id: 'dQw4w9WgXcQ',
          });
          const made = yield* screen.until(
            ({ data }: any) => rowsOf(data.video.value).length === 1,
          );
          expect(
            rowsOf<{ strength: string }>(made.data.video.value)[0]?.strength,
          ).toBe('heavy');
        }),
      ),
    30_000,
  );

  it(
    'says a link is already on the Computer, and opens that video',
    () =>
      run(
        Effect.gen(function* () {
          const { mounted, list } = yield* openOn(fakeServer);
          yield* list.until(({ data }: any) =>
            readyOf(rowsOf(data.setups.value)),
          );
          list.send({ _tag: 'NewVideoOpened' });
          yield* list.until(({ model }: any) => model.adding);
          const sheet = yield* handle(() => list.children.newVideo);
          sheet.send({
            _tag: 'LinkChanged',
            link: 'https://www.youtube.com/watch?v=seedDone001',
          });
          sheet.send({ _tag: 'CreateAsked' });
          const exists = yield* sheet.until(
            ({ model }: any) => model.existing !== null,
          );
          expect(exists.model.problem).toBe(
            'This video is already on Ada-MacBook.',
          );
          sheet.send({ _tag: 'ExistingOpened' });
          const screen = yield* videoWith(mounted, 'seedDone001');
          expect(screen.model).toMatchObject({ id: 'seedDone001' });
        }),
      ),
    30_000,
  );

  it(
    'lets yt-dlp use a browser’s sign-in, then drops the warning',
    () =>
      run(
        Effect.gen(function* () {
          const { setup } = yield* openOn(fakeServer);
          const warned = yield* setup.until(({ data }: any) =>
            rowsOf<any>(data.steps.value).some(
              ({ id, status }: any) =>
                id === 'cookies' && status._tag === 'Warning',
            ),
          );
          const cookies = rowsOf<any>(warned.data.steps.value).find(
            ({ id }: any) => id === 'cookies',
          )!.status;
          if (cookies._tag !== 'Warning') throw new Error('not warned');
          const browser = cookies.browsers[0]!;
          setup.send({ _tag: 'SheetOpened' });
          setup.send({ _tag: 'BrowserPicked', browser });
          setup.send({ _tag: 'CookiesAsked' });
          const ended = yield* setup.until(
            ({ model }: any) => model.busy === null && !model.sheet,
          );
          expect(ended.model.problem).toBeNull();
          yield* setup.until(({ data }: any) =>
            rowsOf<any>(data.steps.value).some(
              ({ id, status }: any) =>
                id === 'cookies' && status._tag === 'Done',
            ),
          );
        }),
      ),
    30_000,
  );

  it(
    'shows what blocks Setup, and checks again',
    () =>
      run(
        Effect.gen(function* () {
          const { setup } = yield* openOn(
            fakeServerWith({ missing: ['ffmpeg'] }),
          );
          const blocked = yield* setup.until(({ data }: any) =>
            rowsOf<any>(data.steps.value).some(
              ({ id, status }: any) =>
                id === 'ffmpeg' && status._tag === 'Blocked',
            ),
          );
          expect(
            rowsOf<any>(blocked.data.steps.value).find(
              ({ id }: any) => id === 'ffmpeg',
            )?.status,
          ).toMatchObject({ command: 'brew install ffmpeg' });
          expect(setup.send({ _tag: 'RetryAsked' })).not.toBe('refused');
          const ended = yield* setup.until(
            ({ model }: any) => model.busy === null,
          );
          expect(ended.model.problem).toBeNull();
        }),
      ),
    30_000,
  );
});
