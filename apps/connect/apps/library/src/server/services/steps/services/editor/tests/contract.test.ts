import { NodeServices } from '@effect/platform-node';
import { Effect, Fiber, Layer, Option } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  makeClaude,
  recordings,
} from '@kestack/ai-toolkit/harness/claude/fake';
import type {
  Recording,
  RecordingEntry,
} from '@kestack/ai-toolkit/harness/claude/fake';
import { FakeWorld } from '@kestack/kabuki/fake';
import { ToolGone } from '../../../../programs/contract/index.ts';
import { programs } from '../../../../programs/fake/index.ts';
import { Editor, EditorFailed } from '../contract/index.ts';
import type { Told } from '../contract/index.ts';
import { editor } from '../fake/index.ts';
import { editorLayer, overlappingParts } from '../real/index.ts';

const TOLD: Told = {
  title: 'Keeping bees',
  channel: 'The Bee Channel',
  sentences: [1, 2, 3, 4].map((n) => ({
    n,
    start: n * 10,
    text: `Sentence ${n}.`,
  })),
};

const CUT = {
  from: 2,
  to: 2,
  kind: 'Ad',
  lightest: 'Light',
  reason: 'An advert',
} as const;

const SUMMARY = {
  overview: 'What bees need.',
  points: [{ text: 'A hive', sentence: 3 }],
  chapters: [{ title: 'Hello', sentence: 1 }],
};

const SIGNED_OUT = 'authentication_failed' as const;

const quiet = () => Effect.void;

const structured = recordings.find(({ name }) => name === 'structured')!;

const answering = (output: unknown): Recording => ({
  name: 'structured',
  entries: structured.entries.map((entry): RecordingEntry =>
    'message' in entry && entry.message.type === 'result'
      ? {
          message: {
            ...entry.message,
            structured_output: output,
          } as typeof entry.message,
        }
      : entry,
  ),
});

const claude = (recording: Recording) =>
  Layer.provide(
    editorLayer(makeClaude({ linger: 0, recordings: [recording] })),
    FakeWorld.make([programs]).layer,
  );

const keepsTheContract = (
  cuts: Layer.Layer<Editor>,
  summary: Layer.Layer<Editor>,
) => {
  it('finds cuts between the first and the last sentence', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { findCuts } = yield* Editor;
        const found = yield* findCuts(TOLD, quiet);
        expect(found.length).toBeGreaterThan(0);
        for (const { from, to, reason } of found) {
          expect(from).toBeGreaterThanOrEqual(1);
          expect(to).toBeGreaterThanOrEqual(from);
          expect(to).toBeLessThanOrEqual(4);
          expect(reason).not.toBe('');
        }
      }).pipe(Effect.provide(cuts)),
    ));

  it('sums a video up, each point and chapter at a sentence', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { summarise } = yield* Editor;
        const found = yield* summarise(TOLD, quiet);
        expect(found.overview).not.toBe('');
        for (const { sentence } of [...found.points, ...found.chapters])
          expect(TOLD.sentences.map(({ n }) => n)).toContain(sentence);
      }).pipe(Effect.provide(summary)),
    ));
};

describe('real, over a Claude that replays', () => {
  keepsTheContract(
    claude(answering({ cuts: [CUT] })),
    claude(answering(SUMMARY)),
  );

  const findCuts = (layer: Layer.Layer<Editor>) =>
    Effect.runPromise(
      Effect.flatMap(Editor, (service) =>
        Effect.flip(service.findCuts(TOLD, quiet)),
      ).pipe(Effect.provide(layer)),
    );

  it('refuses an answer in another shape', async () =>
    expect(await findCuts(claude(answering({ answer: 5 })))).toBeInstanceOf(
      EditorFailed,
    ));

  it('refuses a sentence that is not there, after asking twice', async () => {
    const failed = await findCuts(
      claude(answering({ cuts: [{ ...CUT, to: 99 }] })),
    );
    expect(failed).toEqual(
      new EditorFailed({
        why: 'Claude gave an answer that does not fit: sentence 99 is not one of 1 to 4',
      }),
    );
  });

  it('says Claude Code is signed out', async () => {
    const signedOut: Recording = {
      ...structured,
      entries: structured.entries.map((entry): RecordingEntry => {
        if (!('message' in entry) || entry.message.type !== 'assistant')
          return entry;
        const { message } = entry;
        return { message: { ...message, error: SIGNED_OUT } };
      }),
    };
    expect(await findCuts(claude(signedOut))).toEqual(
      new ToolGone({ tool: 'Claude Code', state: 'SignedOut' }),
    );
  });

  it('fails when Claude Code ends by itself', async () => {
    const crashed: Recording = {
      ...structured,
      entries: [...structured.entries.slice(0, 5), { exit: 'it crashed' }],
    };
    expect(await findCuts(claude(crashed))).toBeInstanceOf(EditorFailed);
  });
});

describe('fake', () => {
  const world = FakeWorld.make([editor()]);
  const layer = Layer.provide(world.layer, NodeServices.layer);
  const press = (control: string, payload: unknown = {}) =>
    world.control('editor', control, payload);

  keepsTheContract(layer, layer);

  it('fails, is signed out, holds and lets go', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { findCuts } = yield* Editor;
        const asked = findCuts(TOLD, quiet);
        yield* press('Break', { why: 'Claude is busy' });
        expect(yield* Effect.flip(asked)).toBeInstanceOf(EditorFailed);
        yield* press('LoseTool', { tool: 'Claude Code', state: 'SignedOut' });
        expect(yield* Effect.flip(asked)).toBeInstanceOf(ToolGone);
        yield* press('Mend');
        yield* press('Hold', { call: 'findCuts' });
        const held = yield* Effect.forkScoped(asked);
        expect(
          yield* Effect.timeoutOption(Fiber.await(held), '50 millis'),
        ).toEqual(Option.none());
        yield* press('LetGo');
        expect(yield* Fiber.join(held)).not.toEqual([]);
      }).pipe(Effect.scoped, Effect.provide(layer)),
    ));
});

describe('a long video', () => {
  it('is read in parts that overlap, and none is left out', () => {
    const all = Array.from({ length: 25 }, (_, at) => at);
    const parts = overlappingParts(all, 10, 2);
    expect(parts.map((part) => [part[0], part.at(-1)])).toEqual([
      [0, 9],
      [8, 17],
      [16, 24],
    ]);
    expect(overlappingParts([1, 2, 3], 10, 2)).toEqual([[1, 2, 3]]);
  });
});
