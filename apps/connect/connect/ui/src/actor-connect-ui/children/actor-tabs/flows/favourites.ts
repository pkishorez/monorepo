import { Act, Locator } from '@kestack/kabuki/fake';
import { codingAgents, macbook, net, studio } from '../../../../fakes/index.ts';
import type { Ask } from './asks.ts';
import {
  AWAY,
  button,
  chats,
  facts,
  goesBack,
  inChat,
  press,
} from './places.ts';
import {
  CHANGED,
  CLAUDE_ON_OPUS,
  looksAtTab,
  newChatUses,
  picks,
} from './settings.ts';
import { asks } from './talking.ts';

const { label, role, text } = Locator;

const WORK = 'Claude work';

const KEPT = 'Opus in the Favourites';

const SEVERAL = `${studio.name} beside the other Computer`;

const ON_STUDIO = `new chats on ${studio.name}`;

const studioLines = [studio.address, studio.launcher].map((host) => ({ host }));

export const connectsStudio = chats.step(`Connects ${studio.name} too`, {
  do: [
    press('Computers'),
    press('Connect another Computer'),
    Act.on(studio.machine, studio.power.do.TurnOn()),
    Act.waitFor(text(`${studio.name} is here`)),
    press('Close'),
    press('Assistant'),
  ],
  see: [button(newChatUses('Claude'))],
  unless: [...AWAY, ...CHANGED, SEVERAL],
  gives: [SEVERAL],
});

export const keepsOpus = chats.step('Keeps Claude with Opus as a Favourite', {
  do: [
    press(newChatUses('Claude')),
    picks('Claude, Opus'),
    press('Keep in Favourites'),
    Act.waitFor(button('Remove from Favourites')),
    picks('Claude, Automatic'),
    goesBack,
  ],
  see: [button(newChatUses('Claude'))],
  unless: [...AWAY, ...CHANGED, ON_STUDIO],
  gives: [KEPT],
});

export const startsWithFavourite = (ask: Ask) => {
  const { to, see, needs, unless, gives, do: asking } = asks(ask);
  return chats.step(`Picks the Favourite, and asks “${ask.prompt}”`, {
    about: ask.about,
    do: [
      press(newChatUses('Claude')),
      looksAtTab('Favourites'),
      picks('Opus, Claude'),
      goesBack,
      Act.waitFor(button(newChatUses('Opus'))),
      ...asking,
    ],
    to,
    see: [...see, button('This chat uses: Opus')],
    needs: [...needs, KEPT],
    unless: [...unless, ...CHANGED, SEVERAL],
    gives,
  });
};

export const addsWorkAccount = chats.step('Adds Claude’s work account', {
  do: [
    press('Computers'),
    press('Add an agent'),
    Act.click(text('From a folder')),
    Act.click(role('option', { name: '.claude-work, Claude' })),
    Act.waitFor(text(WORK)),
    press('Assistant'),
  ],
  see: [button(newChatUses('Claude'))],
  unless: [...AWAY, ...CHANGED, SEVERAL, 'a second Claude'],
  gives: ['a second Claude'],
});

export const picksWorkAccount = chats.step('Picks the work account', {
  do: [
    press(newChatUses('Claude')),
    looksAtTab(WORK),
    picks(`${WORK}, Automatic`),
    goesBack,
  ],
  see: [button(newChatUses(WORK))],
  needs: ['a second Claude'],
  unless: [...AWAY, CLAUDE_ON_OPUS],
  ends: ['a second Claude'],
});

export const changesComputer = (words: string) =>
  chats.step(`Types “${words}”, then picks ${studio.name}`, {
    about: 'The words stay',
    do: [
      Act.type(label('Ask the Assistant'), words),
      press(newChatUses('Claude')),
      press(`Computer, ${macbook.name}`),
      Act.click(text(studio.name)),
      Act.waitFor(button(`Computer, ${studio.name}`)),
      goesBack,
    ],
    see: [
      label('Ask the Assistant').hasValue(words),
      button(newChatUses('Claude')),
    ],
    needs: [SEVERAL],
    unless: [...AWAY, facts.voice, ON_STUDIO],
    gives: [ON_STUDIO],
  });

export const sendsThere = (ask: Ask) =>
  chats.step(`Sends “${ask.prompt}” there`, {
    about: ask.about,
    do: [
      Act.on(studio.machine, codingAgents.do.Answer({ parts: ask.answer })),
      press('Start a chat'),
      Act.waitFor(text(ask.ends)),
    ],
    to: inChat(ask),
    needs: [ON_STUDIO],
    gives: [facts.chat(ask)],
  });

export const keepsOneOnStudio = chats.step(
  `Keeps one on ${studio.name}, and goes back to the first`,
  {
    do: [
      press(newChatUses('Claude')),
      press(`Computer, ${macbook.name}`),
      Act.click(text(studio.name)),
      Act.waitFor(button(`Computer, ${studio.name}`)),
      press('Keep in Favourites'),
      Act.waitFor(button('Remove from Favourites')),
      press(`Computer, ${studio.name}`),
      Act.click(text(macbook.name)),
      Act.waitFor(button(`Computer, ${macbook.name}`)),
      goesBack,
    ],
    see: [button(newChatUses('Claude'))],
    needs: [SEVERAL],
    unless: [...AWAY, ON_STUDIO],
    gives: ['a Favourite on the other Computer'],
  },
);

export const studioGoesAway = chats.step(`The line to ${studio.name} drops`, {
  do: studioLines.map((line) => net.do.Cut(line)),
  needs: [SEVERAL],
  unless: [ON_STUDIO],
  gives: ['no line to the other Computer'],
});

export const seesItAway = chats.step('Finds that Favourite can’t be picked', {
  do: [press(newChatUses('Claude')), looksAtTab('Favourites')],
  see: [
    role('radio', {
      name: `Automatic, Claude on ${studio.name}, away`,
    }).disabled(),
  ],
  needs: ['a Favourite on the other Computer', 'no line to the other Computer'],
});
