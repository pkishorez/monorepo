import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Letters } from '../index.ts';

const story = Story.for(Letters);

type Seen = Instance<typeof Letters>;

const TO_MOM =
  'Mom, thank you for every Sunday call. I never said it enough: you made home wherever we were.';
const TO_MOM_AGAIN =
  'Mom, I wrote this again on the train. Thank you, for all of it.';
const TO_SAM = 'Sam, the bike is yours. Ride it somewhere far.';

const ada = 'ada@kestack.test';

const written = (to: string, body: string) => [
  story.send({ _tag: 'WriteChosen' }),
  story.send({ _tag: 'ToTyped', to }),
  story.send({ _tag: 'BodyTyped', body }),
  story.send({ _tag: 'SaveChosen' }),
];

const vault = (mode: 'answering' | 'slow' | 'unreachable') =>
  Story.control('vault', 'SetVault', { vault: mode });

const lettersOf = (letters: Seen) => {
  const result = letters.data?.letters?.value;
  return result === undefined || result._tag === 'Pending'
    ? []
    : (result.value ?? []);
};

const shown = (letters: Seen) =>
  lettersOf(letters)
    .map(({ to, body, link }) => `${to}|${body}|${link}`)
    .sort()
    .join('\n');

const showing =
  (
    expected: ReadonlyArray<{
      readonly to: string;
      readonly body: string;
      readonly link: string;
    }>,
    { saving = 0 }: { readonly saving?: number } = {},
  ) =>
  (letters: Seen) =>
    letters._tag === 'Reading' &&
    letters.model.saving === saving &&
    shown(letters) ===
      expected
        .map(({ to, body, link }) => `${to}|${body}|${link}`)
        .sort()
        .join('\n');

const toMom = { to: 'Mom', body: TO_MOM, link: 'ada-to-mom' };

export const stories = [
  story('writes a letter to Mom', {
    steps: written('Mom', TO_MOM),
    expect: showing([toMom]),
    next: [
      story('changes it on her phone', {
        steps: [
          Story.control('vault', 'Wrote', {
            email: ada,
            name: 'Ada',
            to: 'Mom',
            body: TO_MOM_AGAIN,
          }),
        ],
        expect: showing([{ ...toMom, body: TO_MOM_AGAIN }]),
      }),
      story('opens it, then removes it', {
        steps: [
          story.send({ _tag: 'LetterChosen', id: 'ada-to-mom' }),
          story.send({ _tag: 'RemoveChosen', id: 'ada-to-mom' }),
        ],
        expect: showing([]),
      }),
      story('writes to Sam too', {
        steps: written('Sam', TO_SAM),
        expect: showing([
          toMom,
          { to: 'Sam', body: TO_SAM, link: 'ada-to-sam' },
        ]),
      }),
    ],
  }),
  story('tries to keep a letter with nothing in it', {
    steps: [
      story.send({ _tag: 'WriteChosen' }),
      story.send({ _tag: 'SaveChosen' }),
    ],
    expect: (letters) =>
      letters._tag === 'Writing' && letters.model.problem !== null,
  }),
  story('the vault slows down', {
    steps: [vault('slow')],
    expect: showing([]),
    next: [
      story('writes a letter to Mom', {
        steps: written('Mom', TO_MOM),
        expect: showing([{ ...toMom, link: '' }], { saving: 1 }),
        next: [
          story('the vault answers', {
            steps: [vault('answering')],
            expect: showing([toMom]),
          }),
        ],
      }),
      story('the vault goes down', {
        steps: [vault('unreachable')],
        next: [
          story('writes a letter to Mom', {
            steps: written('Mom', TO_MOM),
            expect: (letters) =>
              letters._tag === 'Writing' &&
              letters.state.to === 'Mom' &&
              letters.state.body === TO_MOM &&
              letters.model.problem !== null &&
              lettersOf(letters).length === 0,
          }),
        ],
      }),
    ],
  }),
];
