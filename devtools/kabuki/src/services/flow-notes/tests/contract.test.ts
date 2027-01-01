import { Effect, Layer } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { FlowNotes } from '../contract/index.ts';
import { flowNotes } from '../fake/index.ts';
import { flowNotesAt } from '../real/index.ts';

const NOTES = {
  flagged: { at: 1, flows: ['notes/keeps-one'] },
  tested: { 'notes/keeps-one': null },
};

const BASE = '/flows/shop/main/shop-web/';

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  });
});

afterEach(() => vi.unstubAllGlobals());

const answering = (answer: () => Promise<Response>) =>
  vi.stubGlobal('fetch', vi.fn(answer));

const fake = () => {
  const world = FakeWorld.make([flowNotes], { flows: {} });
  return Layer.effectDiscard(
    Effect.gen(function* () {
      yield* world.control('flow notes', 'Flagged', NOTES.flagged);
      yield* world.control('flow notes', 'Tested', {
        id: 'notes/keeps-one',
        why: null,
      });
    }),
  ).pipe(Layer.provideMerge(world.layer));
};

const real = () => {
  answering(async () => Response.json(NOTES));
  return flowNotesAt(BASE);
};

describe.each([
  ['real', real],
  ['fake', fake],
])('the %s one', (_, layer) => {
  it('gives the notes, and keeps the ticks of these flags only', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const notes = yield* FlowNotes;
        expect(yield* notes.read).toEqual(NOTES);
        expect(yield* notes.seen(1)).toEqual([]);
        yield* notes.keepSeen({ flaggedAt: 1, flows: ['notes/keeps-one'] });
        expect(yield* notes.seen(1)).toEqual(['notes/keeps-one']);
        expect(yield* notes.seen(2)).toEqual([]);
      }).pipe(Effect.provide(layer())),
    ));
});

it('has no notes where DevTools does not serve the app', async () => {
  for (const answer of [
    async () => new Response('<!doctype html>'),
    async () => new Response('', { status: 404 }),
    () => Promise.reject(new Error('offline')),
  ]) {
    answering(answer);
    const notes = await Effect.runPromise(
      Effect.flatMap(FlowNotes, ({ read }) => read).pipe(
        Effect.provide(flowNotesAt(BASE)),
      ),
    );
    expect(notes).toEqual({ flagged: null, tested: {} });
  }
});
