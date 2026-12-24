import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Schedule } from 'effect';
import { describe, expect, it } from 'vitest';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import { libraryTable } from '../db/index.ts';
import type { Step } from '../rpc/library/contract/index.ts';
import {
  add,
  copyFolder,
  makeWorld,
  newFolder,
  ONE,
  openLibrary,
  run,
  tableIn,
  until,
  videoWhen,
} from './library.ts';

type Maker = 'youtube' | 'media' | 'speech' | 'editor';

interface Kill {
  readonly step: Step;
  readonly maker: Maker;
  readonly call: string;
  readonly left: ReadonlyArray<string>;
}

const KILLS: ReadonlyArray<Kill> = [
  {
    step: 'Describe',
    maker: 'youtube',
    call: 'describe',
    left: ['describe', 'download', 'hear', 'findCuts', 'summarise'],
  },
  {
    step: 'Download',
    maker: 'youtube',
    call: 'download',
    left: ['download', 'hear', 'findCuts', 'summarise'],
  },
  {
    step: 'Listen',
    maker: 'speech',
    call: 'hear',
    left: ['hear', 'findCuts', 'summarise'],
  },
  {
    step: 'FindCuts',
    maker: 'editor',
    call: 'findCuts',
    left: ['findCuts', 'summarise'],
  },
  { step: 'Cut', maker: 'media', call: 'cut', left: ['summarise'] },
  {
    step: 'Summarise',
    maker: 'editor',
    call: 'summarise',
    left: ['summarise'],
  },
];

const leftByAKill = ({ step, maker, call }: Kill) =>
  Effect.scoped(
    Effect.gen(function* () {
      const folder = newFolder();
      const world = makeWorld();
      const library = yield* openLibrary(folder, world.layer);
      yield* world.press(maker, 'Hold', { call });
      yield* add(library);
      yield* videoWhen(
        library,
        ({ status }) => status._tag === 'Working' && status.step === step,
      );
      yield* world.asked(maker).pipe(
        Effect.repeat({
          until: (asked) => asked.includes(call),
          schedule: Schedule.spaced('5 millis'),
        }),
      );
      return copyFolder(folder);
    }),
  );

describe('a server killed', () => {
  for (const kill of KILLS)
    it(`during ${kill.step} carries on there, and does nothing twice`, () =>
      run(
        Effect.gen(function* () {
          const folder = yield* leftByAKill(kill);
          const world = makeWorld();
          const library = yield* openLibrary(folder, world.layer);
          expect(yield* until(library, 'Ready')).toMatchObject({
            title: 'Keeping bees',
            transcript: 'Speech',
            cutsFound: true,
            summary: true,
            short: { shorten: 'Light' },
          });
          expect([
            ...(yield* world.asked('youtube')),
            ...(yield* world.asked('speech')),
            ...(yield* world.asked('editor')),
          ]).toEqual(kill.left);
          expect(
            readdirSync(join(folder, 'videos', ONE)).filter((name) =>
              name.startsWith('work-'),
            ),
          ).toEqual([]);
        }),
      ));

  it('while it deletes a video deletes it once it is back', () =>
    run(
      Effect.gen(function* () {
        const folder = newFolder();
        yield* Effect.scoped(
          Effect.gen(function* () {
            const library = yield* openLibrary(folder, makeWorld().layer);
            yield* add(library);
            yield* until(library, 'Ready');
          }),
        );
        const { videos } = libraryTable.entities;
        yield* videos
          .getAndUpdate(
            { list: 'videos', videoId: ONE },
            { status: { _tag: 'Deleting' } },
          )
          .pipe(Effect.provide([tableIn(folder).layer, defaultBroadcaster]));
        expect(existsSync(join(folder, 'videos', ONE))).toBe(true);
        const library = yield* openLibrary(folder, makeWorld().layer);
        yield* videoWhen(library, (_, isDeleted) => isDeleted);
        expect(existsSync(join(folder, 'videos', ONE))).toBe(false);
      }),
    ));
});
