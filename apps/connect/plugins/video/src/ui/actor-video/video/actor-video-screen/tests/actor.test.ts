import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { found, run } from '@kestack/connect/plugin/testing';
import {
  KEY,
  mountVideo,
  opened as openedIn,
  rowsOf,
  screenOf,
} from '../../../tests/world.ts';

const opened = (id: string) =>
  Effect.gen(function* () {
    const mounted = yield* mountVideo();
    const screen = yield* openedIn(mounted, id);
    return { mounted, screen };
  });

describe('VideoScreen', () => {
  it(
    'resumes a stopped video, keeping what its Computer answers',
    () =>
      run(
        Effect.gen(function* () {
          const { screen } = yield* opened('seedStop001');
          screen.send({ _tag: 'ResumeAsked' });
          const resumed = yield* screen.until(
            ({ model, data }: any) =>
              model.busy === null &&
              rowsOf<any>(data.video.value)[0]?.state !== 'stopped',
          );
          expect(resumed.model.problem).toBeNull();
          expect(['queued', 'running', 'done']).toContain(
            rowsOf<any>(resumed.data.video.value)[0]?.state,
          );
        }),
      ),
    20_000,
  );

  it(
    'stops a video while it is made',
    () =>
      run(
        Effect.gen(function* () {
          const { screen } = yield* opened('riverValley');
          screen.send({ _tag: 'StopAsked' });
          const stopped = yield* screen.until(
            ({ model, data }: any) =>
              model.busy === null &&
              rowsOf<any>(data.video.value)[0]?.state === 'stopped',
          );
          expect(stopped.model.problem).toBeNull();
        }),
      ),
    20_000,
  );

  it(
    'deletes a video once confirmed, then leaves its page',
    () =>
      run(
        Effect.gen(function* () {
          const { mounted, screen } = yield* opened('seedDone001');
          screen.send({ _tag: 'DeleteAsked' });
          screen.send({ _tag: 'DeleteConfirmed' });
          yield* found(() => {
            const open = mounted.page()?.children.Video?.children.screen;
            return open !== undefined && open.model.id !== 'seedDone001'
              ? true
              : null;
          });

          mounted.go({
            _tag: 'Video',
            computer: 'ada',
            name: 'default',
            id: 'seedDone001',
          });
          const again = yield* screenOf(mounted);
          const gone = yield* again.until(
            ({ data }: any) =>
              data.video.value._tag !== 'Pending' &&
              rowsOf(data.video.value).length === 0,
          );
          expect(rowsOf(gone.data.video.value)).toEqual([]);
        }),
      ),
    20_000,
  );

  it(
    'keeps the place, the tab and the layout on this device',
    () =>
      run(
        Effect.gen(function* () {
          const { screen } = yield* opened('seedDone001');
          screen.send({
            _tag: 'PlaceKept',
            time: 30,
            following: false,
            transcriptRow: 3,
            cutsRow: 0,
          });
          const kept = yield* screen.until(
            ({ data }: any) => rowsOf<any>(data.watched.value)[0]?.time === 30,
          );
          expect(rowsOf<any>(kept.data.watched.value)[0]).toMatchObject({
            id: `${KEY}/seedDone001`,
            following: false,
            transcriptRow: 3,
            tab: 'summary',
          });

          screen.send({ _tag: 'TabChanged', tab: 'cuts' });
          const tabbed = yield* screen.until(
            ({ data }: any) =>
              rowsOf<any>(data.watched.value)[0]?.tab === 'cuts',
          );
          expect(rowsOf<any>(tabbed.data.watched.value)[0]?.time).toBe(30);

          screen.send({ _tag: 'LayoutChanged', layout: 'theater' });
          const laid = yield* screen.until(
            ({ data }: any) =>
              rowsOf<any>(data.prefs.value)[0]?.layout === 'theater',
          );
          expect(rowsOf<any>(laid.data.prefs.value)[0]?.layout).toBe('theater');
        }),
      ),
    20_000,
  );

  it(
    'opens the Status Page of its Instance',
    () =>
      run(
        Effect.gen(function* () {
          const { mounted, screen } = yield* opened('seedFail001');
          screen.send({ _tag: 'StatusAsked' });
          const status = yield* found(() => mounted.moved[0]);
          expect(status).toEqual({
            _tag: 'Status',
            plugin: 'video',
            at: { computer: 'ada', name: 'default' },
          });
        }),
      ),
    20_000,
  );
});
