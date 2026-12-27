import { Effect, Stream } from 'effect';
import { appHandlersLayer } from '@kestack/connect-sdk/server';
import type { LiveInstance } from '@kestack/kabuki/types';
import type { Items } from '../../../actor-items/index.ts';
import { Programs } from '../../../services/programs/contract/index.ts';
import { Shelf } from '../../../services/shelf/contract/index.ts';
import { Steps } from '../../../services/steps/contract/index.ts';
import { LibraryContract, Refused, youtubeId } from '../contract/index.ts';
import type { VideoRow } from '../contract/index.ts';

type Item = NonNullable<ReturnType<LiveInstance<typeof Items>['child']>>;

const ANSWER_WITHIN = '10 seconds';
const CHECK_WITHIN = '40 seconds';
const TRANSCRIPT_PART = 200;

const refused = (why: string) => new Refused({ why });

const answered = <A, E extends { readonly _tag: string }, R>(
  work: Effect.Effect<A, E, R>,
  within: '10 seconds' | '40 seconds' = ANSWER_WITHIN,
) =>
  work.pipe(
    Effect.timeout(within),
    Effect.mapError((error) =>
      'why' in error && typeof error.why === 'string'
        ? refused(error.why)
        : refused(
            error._tag === 'TimeoutError'
              ? 'The Library took too long to answer'
              : 'The Library is stopping',
          ),
    ),
  );

const newRow = ({
  videoId,
  youtubeId,
  addedAt,
  settings,
}: Pick<
  VideoRow,
  'videoId' | 'youtubeId' | 'addedAt' | 'settings'
>): VideoRow => ({
  videoId,
  youtubeId,
  addedAt,
  settings,
  title: null,
  channel: null,
  seconds: null,
  language: null,
  picture: null,
  original: null,
  transcript: null,
  cutsFound: false,
  short: null,
  summary: false,
  notes: 0,
  status: { _tag: 'Waiting', step: 'Describe' },
});

export const libraryHandlersLayer = (items: LiveInstance<typeof Items>) =>
  appHandlersLayer(
    LibraryContract,
    Effect.gen(function* () {
      const programs = yield* Programs;
      const shelf = yield* Shelf;
      const steps = yield* Steps;

      const findItem = (videoId: string) =>
        Effect.gen(function* () {
          const open = yield* items.until(({ state }) => state._tag === 'Open');
          const item = open.child('items', videoId);
          return item === undefined
            ? yield* refused('This video is not in the Library')
            : item;
        });

      const changed = <E extends { readonly _tag: string }>(
        videoId: string,
        change: (item: Item) => Effect.Effect<void, E>,
      ) =>
        answered(
          Effect.andThen(
            Effect.flatMap(findItem(videoId), change),
            shelf.get(videoId),
          ),
        );

      const notes = (videoId: string) =>
        answered(
          Effect.gen(function* () {
            const { value, meta } = yield* shelf.get(videoId);
            return meta._d
              ? yield* refused('This video is not in the Library')
              : yield* steps.notes(value);
          }),
        );

      return {
        Videos: {
          page: (after) =>
            Effect.mapError(shelf.feed.page(after), ({ why }) => refused(why)),
          notices: shelf.feed.notices,
        },
        Tools: () =>
          Stream.unwrap(
            Effect.map(items.operations.tools(), Stream.fromQueue),
          ).pipe(
            Stream.map((tools) => ({
              tools: tools.map((now) => ({
                ...now,
                fix: programs.fix(now.tool, now.state),
              })),
            })),
            Stream.mapError(() => refused('The Library is stopping')),
          ),
        CheckTools: () => answered(items.operations.checkTools(), CHECK_WITHIN),
        AddVideo: ({ link, ...asked }) =>
          Effect.gen(function* () {
            const id = youtubeId(link);
            if (id === null)
              return yield* refused(
                'This is not the address of a YouTube video',
              );
            yield* answered(
              items.operations.add({
                row: newRow({ ...asked, youtubeId: id }),
              }),
            );
            return yield* changed(asked.videoId, (item) =>
              item.operations.saved(),
            );
          }),
        ChangeSettings: ({ videoId, settings }) =>
          changed(videoId, (item) =>
            item.operations.changeSettings({ settings }),
          ),
        RetryVideo: ({ videoId }) =>
          changed(videoId, (item) => item.operations.retry()),
        DeleteVideo: ({ videoId }) =>
          changed(videoId, (item) => item.operations.remove()),
        Notes: ({ videoId }) => notes(videoId),
        Transcript: ({ videoId, from }) =>
          Effect.map(notes(videoId), ({ transcript }) => {
            const next = from + TRANSCRIPT_PART;
            return {
              lines: transcript
                .slice(from, next)
                .map(({ text, start }) => ({ text, at: start })),
              next: next < transcript.length ? next : null,
            };
          }),
        Summary: ({ videoId }) =>
          Effect.flatMap(notes(videoId), ({ summary }) =>
            summary === null
              ? refused('This video has not been summed up')
              : Effect.succeed(summary),
          ),
      };
    }),
  );
