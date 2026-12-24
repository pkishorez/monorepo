import { Effect } from 'effect';
import { gated } from '../../../shared/index.ts';
import { Speech, SpeechFailed } from '../contract/index.ts';

const failed = (why: string) => new SpeechFailed({ why });

export const TALK = [
  'Hello and welcome to this video about keeping bees.',
  'This video is brought to you by the Honey Store.',
  'So um you need a hive and a quiet place.',
  'Thank you for watching and see you next time.',
].join(' ');

const SPOKEN = 0.7;

export const spokenWords = (talk: string) =>
  talk.split(' ').map((text, at) => ({ text, start: at, end: at + SPOKEN }));

export const speech = (talk = TALK) =>
  gated({
    name: 'speech',
    service: Speech,
    make: (pass) => ({
      hear: (_, { getting, hearing }) =>
        Effect.gen(function* () {
          yield* getting(0.5);
          yield* Effect.catchTag(pass('hear', failed), 'ToolGone', ({ tool }) =>
            Effect.fail(failed(`${tool} is missing`)),
          );
          yield* hearing(1);
          return talk === '' ? [] : spokenWords(talk);
        }),
    }),
  });
