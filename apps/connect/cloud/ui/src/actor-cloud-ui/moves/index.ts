import { Locator, Move, Step } from '@kestack/kabuki/fake';
import type { World } from '@kestack/kabuki/fake/types';
import {
  ada,
  cloud,
  connectPage,
  downloads,
  grace,
  line,
  net,
  signIn,
} from '../../fakes/index.ts';
import { moves as connectScreenMoves } from '../children/actor-connect-screen/moves/index.ts';
import { CloudUi } from '../index.ts';

const button = (name: string) => Step.click(Locator.role('button', { name }));

const toGoogle = button('Continue with Google');

const atGoogle = Step.gap(1.4);

const hasComputer = (world: World, { email }: typeof ada) =>
  cloud.now(world).computers.some((one) => one.email === email);

const addComputer = (world: World, who: typeof ada) =>
  hasComputer(world, who)
    ? []
    : [cloud.do.AddComputer({ email: who.email, name: who.computer })];

const everythingWorks = [
  net.do.Restore(line),
  downloads.do.MendDownloads(),
  connectPage.do.LetStart(),
];

const signsIn = (world: World, who: typeof ada) => [
  ...everythingWorks,
  ...addComputer(world, who),
  net.do.HoldAnswers(line),
  downloads.do.HoldDownloads(),
  connectPage.do.HoldStart(),
  signIn.do.SignInAs(who),
  Step.gap(1.2),
  net.do.LetAnswersGo(line),
  Step.gap(1.2),
  downloads.do.LetDownloadsGo(),
  Step.gap(0.8),
  connectPage.do.LetStart(),
];

const signsInSlowly = (world: World, who: typeof ada) => [
  ...addComputer(world, who),
  net.do.HoldAnswers(line),
  downloads.do.HoldDownloads(),
  connectPage.do.HoldStart(),
  signIn.do.SignInAs(who),
];

const cloudUi = Move.for(CloudUi, ({ _tag }, world) => {
  const { isAway } = signIn.now(world);
  return [
    ...(_tag === 'SignedOut' && isAway !== true
      ? [
          Move.make(
            'Signs in as Ada, all the way',
            [toGoogle, atGoogle, ...signsIn(world, ada)],
            { about: 'Google, Cloud, the download, and Connect opens' },
          ),
          Move.make('Closes Google', [toGoogle, atGoogle, signIn.do.Cancel()]),
          Move.make('Google can’t be reached', [
            toGoogle,
            atGoogle,
            signIn.do.GoAway(),
          ]),
        ]
      : []),
    ...(_tag === 'SigningIn'
      ? [
          Move.make('Ada signs in, all the way', signsIn(world, ada)),
          Move.make(
            'Ada signs in, one thing at a time',
            signsInSlowly(world, ada),
            {
              about: 'Cloud, the download and Connect each wait for you',
            },
          ),
          !hasComputer(world, grace) &&
            Move.make(
              'Grace signs in, who is new',
              [...everythingWorks, signIn.do.SignInAs(grace)],
              { about: 'No Computer runs Connect yet' },
            ),
          Move.make('Closes Google', [signIn.do.Cancel()]),
          Move.make('Google can’t be reached', [signIn.do.GoAway()]),
        ]
      : []),
    _tag === 'Unchecked' &&
      isAway !== true &&
      Move.make('Tries again', [button('Try again')]),
    isAway === true &&
      Move.make(
        'The sign-in can be reached again',
        _tag === 'Unchecked'
          ? [signIn.do.ComeBack(), Step.gap(0.6), button('Try again')]
          : [signIn.do.ComeBack()],
      ),
  ];
});

export const moves = [cloudUi, ...connectScreenMoves];
