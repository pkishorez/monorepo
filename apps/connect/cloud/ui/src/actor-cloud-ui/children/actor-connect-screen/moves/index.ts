import { Locator, Move, Step } from '@kestack/kabuki/fake';
import {
  ada,
  cloud,
  connectPage,
  downloads,
  grace,
  line,
  net,
  signIn,
} from '../../../../fakes/index.ts';
import { ConnectScreen } from '../index.ts';
import { openingStep, screen } from '../shared/index.ts';

const button = (name: string) => Step.click(Locator.role('button', { name }));

const item = (name: string) => Step.click(Locator.role('menuitem', { name }));

const connectScreen = Move.for(ConnectScreen, (now, world) => {
  const { waiting, cut } = net.now(world);
  const { held, breaks, files } = downloads.now(world);
  const { starts, shows } = connectPage.now(world);
  const shown = screen(now);
  const { account, accounts } = now.props;
  const isAskingCloud = waiting.includes(line.host);
  const isCloudAway = cut.includes(line.host);
  const isGetting =
    held && files.some(({ status }) => status._tag === 'Downloading');
  const isStarting = shows === 'Starting' && starts === 'Never';
  const accountsMenu = button(`Accounts. Signed in as ${account.email}`);
  const next = accounts.find(({ id }) => id !== account.id);
  return [
    isAskingCloud &&
      !isCloudAway &&
      Move.make('Cloud answers', [net.do.LetAnswersGo(line)]),
    !isCloudAway &&
      Move.make('Cloud can’t be reached', [
        net.do.Cut(line),
        net.do.LetAnswersGo(line),
      ]),
    isCloudAway &&
      Move.make('Cloud comes back', [net.do.Restore(line)], {
        about: 'It is asked again every 3 seconds',
      }),
    ...(isGetting
      ? [
          Move.make('The download finishes', [downloads.do.LetDownloadsGo()]),
          Move.make('The download breaks off', [
            downloads.do.BreakDownloads(),
            downloads.do.LetDownloadsGo(),
          ]),
        ]
      : []),
    ...(isStarting
      ? [
          Move.make('Connect is ready', [connectPage.do.LetStart()], {
            about: 'After 30 seconds without it, Cloud stops waiting',
          }),
        ]
      : []),
    ...(shown._tag === 'FirstComputer' && !isCloudAway
      ? [
          Move.make(
            'Connect runs on the first Computer',
            [
              cloud.do.AddComputer({
                email: account.email,
                name: `${account.name}-MacBook`,
              }),
            ],
            { about: 'Seen within 3 seconds' },
          ),
        ]
      : []),
    ...(shown._tag === 'Failed' && openingStep(now) !== 'away'
      ? [
          Move.make('Tries again, and it works', [
            net.do.Restore(line),
            downloads.do.MendDownloads(),
            connectPage.do.LetStart(),
            button('Try again'),
          ]),
          !shown.hasUpdate &&
            !isCloudAway &&
            Move.make('A newer Connect comes out', [
              cloud.do.PublishConnect(),
              button('Try again'),
            ]),
          shown.hasUpdate &&
            Move.make('Updates Connect', [
              downloads.do.MendDownloads(),
              connectPage.do.LetStart(),
              button('Update Connect'),
            ]),
        ]
      : []),
    ...(shown._tag === 'Broken'
      ? [
          Move.make('Resets Connect', [
            connectPage.do.LetStart(),
            button('Reset Connect'),
          ]),
        ]
      : []),
    ...(shown._tag === 'Shown' && shows === 'Open'
      ? [
          Move.make('Connect breaks', [connectPage.do.Break()]),
          Move.make('Signs out', [
            accountsMenu,
            Step.gap(0.8),
            item(`Sign out of ${account.email}`),
          ]),
          next === undefined
            ? Move.make('Adds another account', [
                accountsMenu,
                Step.gap(0.8),
                item('Add another account'),
                Step.gap(1.4),
                signIn.do.SignInAs(account.email === ada.email ? grace : ada),
              ])
            : Move.make('Switches to the other account', [
                accountsMenu,
                Step.gap(0.8),
                item(`Switch to ${next.email}`),
              ]),
        ]
      : []),
    breaks &&
      shown._tag !== 'Failed' &&
      Move.make('Downloads work again', [downloads.do.MendDownloads()]),
  ];
});

export const moves = [connectScreen];
