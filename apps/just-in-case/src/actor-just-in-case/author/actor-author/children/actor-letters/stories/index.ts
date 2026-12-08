import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import {
  isOpen,
  yearsFrom,
} from '../../../../../../server/rpc/contract/index.ts';
import { Letters } from '../index.ts';
import { stories as forYou } from '../children/actor-for-you/stories/index.ts';

const story = Story.for(Letters);

type Seen = Instance<typeof Letters>;

const TO_MOM =
  'Mom, thank you for every Sunday call. I never said it enough: you made home wherever we were.';
const TO_MOM_AGAIN =
  'Mom, I wrote this again on the train. Thank you, for all of it.';
const TO_SAM = 'Sam, the bike is yours. Ride it somewhere far.';

const ada = 'ada@kestack.test';

const MOM = 'mom@kestack.test';

const written = (to: string, body: string) => [
  story.send({ _tag: 'WriteChosen' }),
  story.send({ _tag: 'ToTyped', to }),
  story.send({ _tag: 'BodyTyped', body }),
  story.send({ _tag: 'SaveChosen' }),
];

const MARCH_2031 = Date.UTC(2031, 2, 3, 9, 0);
const MARCH_2041 = Date.UTC(2041, 2, 3, 9, 0);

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

const nowOf = (letters: Seen) => letters.data?.now?.value ?? 0;

const momOf = (letters: Seen) =>
  lettersOf(letters).find(({ id }) => id === 'ada-to-mom');

const momOpensOn = (opensAt: number, open: boolean) => (letters: Seen) => {
  const mom = momOf(letters);
  return (
    letters._tag === 'Reading' &&
    mom?.opensAt === opensAt &&
    isOpen(mom.opensAt, nowOf(letters)) === open
  );
};

export const invited = [
  story('sees the invite above their letters', {
    expect: (letters) =>
      letters._tag === 'Reading' &&
      letters.children.forYou?.data?.inbox?.value?.invites.length === 1,
    next: [story.child('forYou', forYou)],
  }),
];

export const stories = [
  story('writes a letter to Mom', {
    steps: written('Mom', TO_MOM),
    expect: (letters) => {
      const mom = momOf(letters);
      return (
        showing([toMom])(letters) &&
        mom?.opensAt === yearsFrom(nowOf(letters), 1) &&
        !mom.public
      );
    },
    next: [
      story('changes it on her phone', {
        steps: [
          Story.control('vault', 'Wrote', {
            email: ada,
            name: 'Ada',
            to: 'Mom',
            body: TO_MOM_AGAIN,
            opensInDays: 365,
            public: false,
            recipients: [],
          }),
        ],
        expect: showing([{ ...toMom, body: TO_MOM_AGAIN }]),
      }),
      story('opens it', {
        steps: [story.send({ _tag: 'LetterChosen', id: 'ada-to-mom' })],
        expect: (letters) =>
          letters._tag === 'Writing' &&
          letters.state.id === 'ada-to-mom' &&
          letters.state.body === TO_MOM,
        next: [
          story('removes it', {
            steps: [story.send({ _tag: 'RemoveChosen', id: 'ada-to-mom' })],
            expect: showing([]),
          }),
          story('shares it with Mom by email', {
            steps: [
              story.send({
                _tag: 'RecipientAdded',
                email: ' Mom@Kestack.test ',
              }),
            ],
            expect: (letters) =>
              letters._tag === 'Writing' &&
              letters.state.recipients.join() === MOM,
            next: [
              story('tries to add their own email', {
                steps: [story.send({ _tag: 'RecipientAdded', email: ada })],
                expect: (letters) =>
                  letters._tag === 'Writing' &&
                  letters.state.refused !== null &&
                  letters.state.recipients.join() === MOM,
              }),
              story('takes her email off again', {
                steps: [story.send({ _tag: 'RecipientRemoved', email: MOM })],
                expect: (letters) =>
                  letters._tag === 'Writing' &&
                  letters.state.recipients.length === 0,
              }),
              story('keeps it', {
                steps: [story.send({ _tag: 'SaveChosen' })],
                expect: (letters) =>
                  showing([toMom])(letters) &&
                  momOf(letters)?.recipients.join() === MOM,
              }),
            ],
          }),
          story('chooses March 3, 2031', {
            steps: [story.send({ _tag: 'OpensAtChosen', opensAt: MARCH_2031 })],
            expect: (letters) =>
              letters._tag === 'Writing' &&
              letters.state.opensAt === MARCH_2031,
            next: [
              story('makes it public', {
                steps: [story.send({ _tag: 'PublicChosen', public: true })],
                expect: (letters) =>
                  letters._tag === 'Writing' && letters.state.public,
                next: [
                  story('keeps it', {
                    steps: [story.send({ _tag: 'SaveChosen' })],
                    expect: (letters) =>
                      momOpensOn(MARCH_2031, false)(letters) &&
                      momOf(letters)?.public === true,
                    next: [
                      story('five years pass', {
                        steps: [
                          Story.control('time', 'TimePasses', {
                            days: 5 * 366,
                          }),
                        ],
                        expect: momOpensOn(MARCH_2031, true),
                        next: [
                          story('moves it to March 3, 2041', {
                            steps: [
                              story.send({
                                _tag: 'LetterChosen',
                                id: 'ada-to-mom',
                              }),
                              story.send({
                                _tag: 'OpensAtChosen',
                                opensAt: MARCH_2041,
                              }),
                              story.send({ _tag: 'SaveChosen' }),
                            ],
                            expect: momOpensOn(MARCH_2041, false),
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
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
  story('starts a letter', {
    steps: [story.send({ _tag: 'WriteChosen' })],
    expect: (letters) =>
      letters._tag === 'Writing' && letters.state.id === null,
    next: [
      story('tries to keep it with nothing in it', {
        steps: [story.send({ _tag: 'SaveChosen' })],
        expect: (letters) =>
          letters._tag === 'Writing' && letters.model.problem !== null,
      }),
      story('discards it', {
        steps: [story.send({ _tag: 'DiscardChosen' })],
        expect: showing([]),
      }),
    ],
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
