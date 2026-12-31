import { Act, Locator } from '@kestack/kabuki/fake';
import { localApps, macbook } from '../../../../../../fakes/index.ts';
import type { Ask } from './asks.ts';
import {
  AWAY,
  button,
  chats,
  facts,
  goesBack,
  inChat,
  onMacbook,
  press,
} from './places.ts';
import { asks, says } from './talking.ts';

const { text } = Locator;

const CARD = 'Add this App?';

const PULSE = {
  id: 'pulse',
  name: 'Pulse',
  icon: 'activity',
  description: 'How each day went',
};

const FOLDER = '/Users/ada/.local/share/kestack/connect/sources/pulse';

const waiting = 'a new App to say yes or no to';

const offers = (
  prompt: string,
  after: string,
): Ask & { readonly after: string } => ({
  prompt,
  about: 'Claude offers a new App, and waits',
  answer: [
    { says: 'A small App for that, called Pulse.' },
    { uses: 'add_app', args: { new: PULSE } },
    { says: after },
  ],
  ends: CARD,
  after,
});

export const pulse = offers(
  'Make me an App for how my day went',
  'Pulse runs. Rate your day whenever you like.',
);

export const noPulse = offers('Could an App keep my mood?', 'Then I leave it.');

const reloads = (prompt: string, ends: string): Ask => ({
  prompt,
  about: 'Claude changes the code, and builds it',
  answer: [{ uses: 'reload_app', args: { folder: FOLDER } }, { says: ends }],
  ends,
});

export const asksFor = (ask: Ask) => {
  const { to, needs, unless, gives, do: asking } = asks(ask);
  return chats.step(`Asks “${ask.prompt}”`, {
    about: ask.about,
    do: asking,
    to,
    see: [text(FOLDER), button('Add'), button('Not now')],
    needs,
    unless,
    gives: [...gives, waiting],
  });
};

export const saysYes = inChat(pulse).step('Says yes to Pulse', {
  do: [press('Add'), Act.waitFor(text(pulse.after))],
  see: [text(CARD).absent(), button('Pulse')],
  needs: [waiting],
  unless: AWAY,
  gives: [facts.pulse],
  ends: [waiting],
});

export const saysNo = inChat(noPulse).step('Says not now', {
  do: [press('Not now'), Act.waitFor(text(noPulse.after))],
  see: [text(CARD).absent(), button('Pulse').absent()],
  needs: [waiting],
  unless: AWAY,
  ends: [waiting],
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
