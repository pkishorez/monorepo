import { Act, Locator } from '@kestack/kabuki/fake';
import { localApps, macbook } from '../../../../../../fakes/index.ts';
import { offers } from './asks.ts';
import type { Ask, Offer } from './asks.ts';
import {
  AWAY,
  button,
  facts,
  goesBack,
  inChat,
  onMacbook,
  press,
} from './places.ts';
import { asksAndIsAsked, decides, says } from './talking.ts';

const { text } = Locator;

const CARD = 'Add this App?';

const PULSE = {
  id: 'pulse',
  name: 'Pulse',
  icon: 'activity',
  description: 'How each day went',
};

const FOLDER = '/Users/ada/.local/share/kestack/connect/sources/pulse';

const pulseFor = (prompt: string) =>
  offers({
    prompt,
    about: 'Claude offers a new App, and waits',
    answer: [
      { says: 'A small App for that, called Pulse.' },
      { uses: 'add_app', args: { new: PULSE } },
    ],
    ends: CARD,
    replies: {
      done: 'Pulse runs. Rate your day whenever you like.',
      refused: 'Then I leave it.',
    },
  });

export const pulse = pulseFor('Make me an App for how my day went');

export const noPulse = pulseFor('Could an App keep my mood?');

const reloads = (prompt: string, ends: string): Ask => ({
  prompt,
  about: 'Claude changes the code, and builds it',
  answer: [{ uses: 'reload_app', args: { folder: FOLDER } }, { says: ends }],
  ends,
});

export const asksForPulse = (offer: Offer) =>
  asksAndIsAsked(offer, {
    see: [text(FOLDER), button('Add'), button('Not now')],
  });

export const saysYes = decides(pulse, 'Says yes to Pulse', {
  do: [press('Add')],
  reply: 'done',
  see: [button('Pulse')],
  gives: [facts.pulse],
});

export const saysNo = decides(noPulse, 'Says not now', {
  do: [press('Not now')],
  reply: 'refused',
  see: [button('Pulse').absent()],
});

const shownAs = (state: string) => [
  goesBack,
  Act.waitFor(text(pulse.prompt)),
  press('Computers'),
  Act.waitFor(button(`Pulse on ${macbook.name}`)),
  Act.waitFor(text(state)),
  press('Assistant'),
  Act.click(text(pulse.prompt)),
];

const BROKEN = 'a mistake in Pulse';

const breaks = reloads('Add a chart', 'It does not build yet.');

const fixes = reloads('Go on', 'Pulse has a chart now.');

export const breaksPulse = inChat(pulse).step(
  'Asks for a chart, and Pulse no longer builds',
  {
    about: breaks.about,
    do: [
      onMacbook(localApps.do.BreakBuilds()),
      ...says(breaks, { to: pulse }).do,
      ...shownAs('Build failed'),
    ],
    see: [text(breaks.ends)],
    needs: [facts.pulse],
    unless: [...AWAY, BROKEN],
    gives: [BROKEN],
  },
);

export const fixesPulse = inChat(pulse).step(
  'Lets Claude go on, and Pulse runs again',
  {
    about: fixes.about,
    do: [
      onMacbook(localApps.do.FixBuilds()),
      ...says(fixes, { to: pulse }).do,
      ...shownAs('Running'),
    ],
    see: [text(fixes.ends)],
    needs: [BROKEN],
    unless: AWAY,
    ends: [BROKEN],
  },
);
