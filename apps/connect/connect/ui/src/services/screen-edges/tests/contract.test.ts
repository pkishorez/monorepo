import { Effect, Option, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { ScreenEdges } from '../contract/index.ts';
import { screenEdges } from '../fake/index.ts';
import { covered } from '../real/index.ts';

const PHONE = { width: 400, height: 800 };
const EDGES = { top: 50, right: 0, bottom: 34, left: 0 };

describe('real', () => {
  it('covers the bottom of a frame only once the tabs are gone', () => {
    const withTabs = { top: 0, right: 400, bottom: 700, left: 0 };
    expect(covered(EDGES, withTabs, PHONE)).toEqual({ ...EDGES, bottom: 0 });
    expect(covered(EDGES, { ...withTabs, bottom: 800 }, PHONE)).toEqual(EDGES);
  });

  it('covers a part of an edge that something else covers in part', () => {
    const box = { top: 20, right: 400, bottom: 790, left: 0 };
    expect(covered(EDGES, box, PHONE)).toEqual({
      ...EDGES,
      top: 30,
      bottom: 24,
    });
  });
});

describe('fake', () => {
  it('says what covers the frame, and what covers it next', () => {
    const world = FakeWorld.make([screenEdges]);
    return Effect.runPromise(
      Effect.gen(function* () {
        const { covering } = yield* ScreenEdges;
        const now = Effect.map(
          Stream.runHead(covering(document.createElement('div'))),
          Option.getOrThrow,
        );
        expect(yield* now).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
        yield* world.control('screenEdges', 'CoverEdges', EDGES);
        expect(yield* now).toEqual(EDGES);
      }).pipe(Effect.provide(world.layer)),
    );
  });
});
