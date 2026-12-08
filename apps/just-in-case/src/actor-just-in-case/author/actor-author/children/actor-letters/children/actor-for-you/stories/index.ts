import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { ForYou } from '../index.ts';

const story = Story.for(ForYou);

type Seen = Instance<typeof ForYou>;

const ada = 'ada@kestack.test';

const idOf = (email: string) =>
  `local_${btoa(email).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;

const grace = idOf('grace@kestack.test');

const graceWrote = (
  to: string,
  body: string,
  opensInDays: number,
  recipients: ReadonlyArray<string>,
) =>
  Story.control('vault', 'Wrote', {
    email: 'grace@kestack.test',
    name: 'Grace',
    to,
    body,
    opensInDays,
    public: false,
    recipients,
  });

const passes = (days: number) => Story.control('time', 'TimePasses', { days });

const inboxOf = (forYou: Seen) => forYou.data?.inbox?.value ?? null;

const invitedBy = (forYou: Seen) =>
  (inboxOf(forYou)?.invites ?? [])
    .filter(({ from }) => !forYou.model.answered.includes(from))
    .map(({ name }) => name)
    .join(', ');

const shown = (forYou: Seen) =>
  (inboxOf(forYou)?.senders ?? [])
    .flatMap(({ name, letters }) =>
      letters.map(({ _tag, to }) => `${name}: ${to} (${_tag})`),
    )
    .join('\n');

const showing =
  (...letters: ReadonlyArray<string>) =>
  (forYou: Seen) =>
    forYou._tag === 'Listing' &&
    invitedBy(forYou) === '' &&
    shown(forYou) === letters.join('\n');

const OPEN = 'Grace: Ada (Opened)';

const OPEN_WORDS = 'I hope you never need this one.';

const reading = (tag: 'Opened' | 'Sealed' | null) => (forYou: Seen) =>
  forYou._tag === 'Reading' &&
  ((inboxOf(forYou)?.senders ?? [])
    .flatMap(({ from, letters }) =>
      letters.filter(
        ({ id }) => from === forYou.state.from && id === forYou.state.id,
      ),
    )
    .at(0)?._tag ?? null) === tag;
const BIRTHDAY = 'Grace: Ada, on your birthday';
const TEN_YEARS = 'Grace: Ada, in ten years (Sealed)';

export const stories = [
  story('accepts Grace’s invite', {
    steps: [story.send({ _tag: 'AcceptChosen', from: grace })],
    expect: showing(OPEN, `${BIRTHDAY} (Sealed)`, TEN_YEARS),
    next: [
      story('reads her open letter', {
        steps: [
          story.send({ _tag: 'LetterChosen', from: grace, id: 'grace-to-ada' }),
        ],
        expect: (forYou) =>
          forYou._tag === 'Reading' && forYou.state.id === 'grace-to-ada',
        next: [
          story('puts it down', {
            steps: [story.send({ _tag: 'ReaderClosed' })],
            expect: (forYou) => forYou._tag === 'Listing',
          }),
          story('Grace seals it again for a year', {
            steps: [graceWrote('Ada', OPEN_WORDS, 365, [ada])],
            expect: reading('Sealed'),
          }),
          story('Grace stops sharing it', {
            steps: [graceWrote('Ada', OPEN_WORDS, -30, [])],
            expect: reading(null),
          }),
        ],
      }),
      story('a day passes', {
        steps: [passes(1)],
        expect: showing(`${BIRTHDAY} (Opened)`, OPEN, TEN_YEARS),
        next: [
          story('Grace moves her birthday letter a year on', {
            steps: [
              graceWrote(
                'Ada, on your birthday',
                'Not yet. Next year, I promise.',
                366,
                [ada],
              ),
            ],
            expect: showing(OPEN, `${BIRTHDAY} (Sealed)`, TEN_YEARS),
          }),
        ],
      }),
      story('Grace stops sharing the ten-year letter', {
        steps: [
          graceWrote(
            'Ada, in ten years',
            'Ten years on. I wonder who you have become.',
            3650,
            [],
          ),
        ],
        expect: showing(OPEN, `${BIRTHDAY} (Sealed)`),
      }),
    ],
  }),
  story('declines Grace’s invite', {
    steps: [story.send({ _tag: 'DeclineChosen', from: grace })],
    expect: showing(),
    next: [
      story('Grace shares one more letter', {
        steps: [graceWrote('Ada, again', 'Are you there?', 0, [ada])],
        expect: showing(),
      }),
    ],
  }),
  story('the vault goes down', {
    steps: [Story.control('vault', 'SetVault', { vault: 'unreachable' })],
    next: [
      story('accepts Grace’s invite', {
        steps: [story.send({ _tag: 'AcceptChosen', from: grace })],
        expect: (forYou) =>
          forYou.model.problem !== null && invitedBy(forYou) === 'Grace',
      }),
    ],
  }),
];
