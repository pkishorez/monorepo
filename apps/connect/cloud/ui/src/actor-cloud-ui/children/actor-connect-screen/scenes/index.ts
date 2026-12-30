import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import {
  cloud,
  connectPage,
  downloads,
  grace,
  line,
  net,
} from '../../../../fakes/index.ts';
import { ConnectScreen, ConnectScreenView } from '../index.ts';

const scene = Scene.for(ConnectScreen, { view: ConnectScreenView });

const { text } = Locator;

const button = (name: string) => Locator.role('button', { name });

const open = text('Connect opens here');

export const onceOpen = [
  scene('Connect breaks', {
    steps: [connectPage.do.Break()],
    see: [text('Connect stopped working')],
    next: [
      scene('Resets it', {
        steps: [Step.click(button('Reset Connect'))],
        see: [open],
      }),
      scene('Can’t reset it, as Cloud is away', {
        steps: [net.do.Cut(line), Step.click(button('Reset Connect'))],
        see: [text('Couldn’t reset: Cloud can’t be reached')],
      }),
    ],
  }),
];

export const whileOpening = [
  scene('Cloud can’t be reached', {
    steps: [net.do.Cut(line), net.do.LetAnswersGo(line)],
    see: [text('Cloud can’t be reached. Trying again…')],
  }),
  scene('Gets Connect', {
    steps: [net.do.LetAnswersGo(line)],
    expect: ({ state }) => state._tag === 'Opening' && state.getting !== null,
    next: [
      scene('The download breaks off', {
        steps: [downloads.do.BreakDownloads(), downloads.do.LetDownloadsGo()],
        see: [text('Connect couldn’t open'), button('Update Connect').absent()],
        next: [
          scene('A newer Connect is out', {
            steps: [cloud.do.PublishConnect(), Step.click(button('Try again'))],
            see: [button('Update Connect')],
            next: [
              scene('Updates to it', {
                steps: [
                  downloads.do.MendDownloads(),
                  connectPage.do.LetStart(),
                  Step.click(button('Update Connect')),
                ],
                see: [open],
              }),
            ],
          }),
        ],
      }),
      scene('Connect starts', {
        steps: [downloads.do.LetDownloadsGo()],
        see: [text('Opening Connect…')],
        next: [
          scene('It is ready', {
            steps: [connectPage.do.LetStart()],
            see: [open, text('Welcome, Ada').absent()],
          }),
        ],
      }),
      scene('An older Connect opens', {
        steps: [
          connectPage.do.BeOlder(),
          connectPage.do.LetStart(),
          downloads.do.LetDownloadsGo(),
        ],
        see: [open, text('Welcome, Ada').absent()],
      }),
    ],
  }),
];

export const firstComputer = [
  scene('Has no Computer yet', {
    see: [
      text('Your first Computer goes here'),
      text('Waiting for it. Connect opens here by itself.'),
    ],
    next: [
      scene('Runs Connect on the first one', {
        steps: [
          cloud.do.AddComputer({ email: grace.email, name: grace.computer }),
        ],
        see: [open],
      }),
      scene('Cloud can’t be reached', {
        steps: [net.do.Cut(line)],
        see: [text('Cloud can’t be reached. Trying again.')],
      }),
    ],
  }),
];
