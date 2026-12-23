import { Effect } from 'effect';
import { gated } from '../../../shared/index.ts';
import { Editor, EditorFailed } from '../contract/index.ts';

const failed = (why: string) => new EditorFailed({ why });

export const editor = () =>
  gated({
    name: 'editor',
    service: Editor,
    make: (pass) => ({
      findCuts: (_, progress) =>
        Effect.gen(function* () {
          yield* pass('findCuts', failed);
          yield* progress(1);
          return [
            {
              from: 2,
              to: 2,
              kind: 'Ad',
              lightest: 'Light',
              reason: 'An advert for the Honey Store',
            },
            {
              from: 4,
              to: 4,
              kind: 'FillerTalk',
              lightest: 'Heavy',
              reason: 'A goodbye',
            },
          ] as const;
        }),
      summarise: (_, progress) =>
        Effect.gen(function* () {
          yield* pass('summarise', failed);
          yield* progress(1);
          return {
            overview: 'What you need to keep bees.',
            points: [{ text: 'You need a hive', sentence: 3 }],
            chapters: [
              { title: 'Hello', sentence: 1 },
              { title: 'What you need', sentence: 3 },
            ],
          };
        }),
    }),
  });
