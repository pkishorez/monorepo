import { Act, Locator } from '@kestack/kabuki/fake';
import { accounts, macbook, studio, voice } from '../../../../fakes/index.ts';
import type { Ask } from './asks.ts';
import {
  AWAY,
  button,
  chats,
  facts,
  goesBack,
  inChat,
  kept,
  press,
  words as written,
} from './places.ts';
import {
  AUTOMATIC,
  CHANGED,
  CLAUDE_ON_OPUS,
  looksAtTab,
  newChatUses,
  ON_OPUS,
  picks,
} from './settings.ts';
import { asks } from './talking.ts';
import { listens } from './voice.ts';

const { label, role, text } = Locator;

const SECOND = 'Claude 2';

const WORK = 'Claude Work';

const HAS_WORK = 'a second Claude account';

const ON_WORK = 'the work account for new chats';

const LOST = 'a picked account that is gone';

const SEVERAL = `${studio.name} beside the other Computer`;

const ON_STUDIO = `new chats on ${studio.name}`;

export const connectsStudio = chats.step(`Connects ${studio.name} too`, {
  do: [
    press('Computers'),
    press('Connect another Computer'),
    Act.on(studio.machine, studio.power.do.TurnOn()),
    Act.waitFor(text(`${studio.name} is here`)),
    press('Close'),
    press('Assistant'),
  ],
  see: [button(newChatUses(AUTOMATIC))],
  unless: [...AWAY, ...CHANGED, SEVERAL],
  gives: [SEVERAL],
});

export const keepsOpus = chats.step('Stars Opus', {
  about: 'The first Favourite starts every new chat',
  do: [
    press(newChatUses(AUTOMATIC)),
    looksAtTab('Claude'),
    press('Opus in Favourites'),
    looksAtTab('Favourites'),
    Act.waitFor(role('radio', { name: 'Opus, Claude' })),
    goesBack,
  ],
  see: [button(newChatUses(ON_OPUS))],
  unless: [...AWAY, ...CHANGED, ON_STUDIO],
  gives: [CLAUDE_ON_OPUS],
});

export const startsWithFavourite = (ask: Ask) => {
  const { to, see, needs, unless, gives, do: asking } = asks(ask);
  return chats.step(`Asks “${ask.prompt}” with that Favourite`, {
    about: ask.about,
    do: asking,
    to,
    see: [...see, button(`This chat uses: ${ON_OPUS}`)],
    needs: [...needs, CLAUDE_ON_OPUS],
    unless: [...unless, SEVERAL],
    gives,
  });
};

export const addsWorkAccount = chats.step('Adds a second Claude account', {
  do: [
    press('Computers'),
    press('Add an account'),
    press('Another Claude account'),
    press('Sign in'),
    press('Enter the code'),
    Act.type(label('Code'), 'right'),
    press('Sign in'),
    Act.waitFor(text('Usage')),
    press(`Name, ${SECOND}`),
    Act.type(label('Name'), WORK),
    press('Save name'),
    Act.waitFor(button(`Name, ${WORK}`)),
    goesBack,
    press('Assistant'),
  ],
  see: [button(newChatUses(AUTOMATIC))],
  unless: [...AWAY, ...CHANGED, SEVERAL, facts.todos, HAS_WORK, ON_WORK],
  gives: [HAS_WORK],
});

export const picksWorkAccount = chats.step('Picks the work account', {
  do: [
    press(newChatUses(AUTOMATIC)),
    looksAtTab(WORK),
    Act.waitFor(label(`What is left of ${WORK}`)),
    picks(`${WORK}, Sonnet`),
    goesBack,
  ],
  see: [button(newChatUses(`${WORK}, Sonnet`))],
  needs: [HAS_WORK],
  unless: [...AWAY, CLAUDE_ON_OPUS, ON_WORK],
  gives: [ON_WORK],
});

export const signsWorkOut = chats.step('Signs out of the work account', {
  about: 'Connect never uses another account in its place',
  do: [
    press('Computers'),
    Act.click(text(WORK)),
    press('Sign out'),
    Act.waitFor(text(`Sign out of ${WORK}?`)),
    press('Sign out'),
    Act.waitFor(button('Add an account')),
    Act.waitFor(text(WORK).absent()),
    press('Assistant'),
  ],
  see: [button('Pick another')],
  needs: [HAS_WORK, ON_WORK],
  unless: AWAY,
  ends: [HAS_WORK],
  gives: [LOST],
});

export const picksClaudeInstead = (ask: Ask) =>
  chats.step(`Picks Claude instead, and sends “${ask.prompt}”`, {
    about: ask.about,
    do: [
      press('Pick another'),
      looksAtTab('Claude'),
      picks(AUTOMATIC),
      goesBack,
      ...asks(ask).do,
    ],
    to: inChat(ask),
    needs: [LOST],
    unless: AWAY,
    ends: [LOST, ON_WORK],
    gives: [facts.chat(ask)],
  });

export const changesComputer = (words: string) =>
  chats.step(`Types “${words}”, then picks ${studio.name}`, {
    about: 'The words stay',
    do: [
      Act.type(label('Ask the Assistant'), words),
      press(newChatUses(AUTOMATIC)),
      press(`Computer, ${macbook.name}`),
      Act.click(text(studio.name)),
      Act.waitFor(button(`Computer, ${studio.name}`)),
      goesBack,
    ],
    see: [
      label('Ask the Assistant').hasValue(words),
      button(newChatUses(AUTOMATIC)),
    ],
    needs: [SEVERAL],
    unless: [...AWAY, facts.words, ON_STUDIO],
    gives: [ON_STUDIO],
  });

const ON_BOTH = 'a Favourite on each Computer';

export const starsOnStudio = chats.step(`Stars Sonnet on ${studio.name}`, {
  about: 'The Favourites show each Computer with its own',
  do: [
    press(newChatUses(ON_OPUS)),
    looksAtTab('Claude'),
    press(`Computer, ${macbook.name}`),
    Act.click(text(studio.name)),
    Act.waitFor(button(`Computer, ${studio.name}`)),
    press('Sonnet in Favourites'),
    looksAtTab('Favourites'),
    Act.waitFor(role('radiogroup', { name: `Favourites on ${macbook.name}` })),
    Act.waitFor(role('radiogroup', { name: `Favourites on ${studio.name}` })),
    goesBack,
  ],
  see: [button(newChatUses(AUTOMATIC)), button(`Assistant, on ${studio.name}`)],
  needs: [SEVERAL, CLAUDE_ON_OPUS],
  unless: [...AWAY, facts.words, ON_STUDIO],
  gives: [ON_STUDIO, ON_BOTH],
});

export const picksAcross = chats.step(
  `Picks the Favourite on ${macbook.name}`,
  {
    about: 'The new chat moves to that Computer',
    do: [press(newChatUses(AUTOMATIC)), picks('Opus, Claude'), goesBack],
    see: [
      button(newChatUses(ON_OPUS)),
      button(`Assistant, on ${macbook.name}`),
    ],
    needs: [ON_BOTH, ON_STUDIO],
    unless: AWAY,
    ends: [ON_STUDIO],
  },
);

export const sendsAndSwitches = (words: string) =>
  chats.step(`Says “${words}”, sends it, and looks at ${studio.name}`, {
    about: 'It is not sent to another Computer, and the words stay',
    do: [
      voice.do.HoldWords(),
      voice.do.SayNext({ text: words }),
      press('Talk'),
      listens,
      press('Start a chat'),
      press(`Assistant, on ${macbook.name}`),
      Act.click(text(studio.name)),
      voice.do.LetWordsCome(),
      Act.waitFor(kept('Ask the Assistant', words)),
    ],
    to: written.forNew,
    see: [button(`Assistant, on ${studio.name}`), button('Start a chat')],
    needs: [SEVERAL],
    unless: [...AWAY, facts.noMicrophone, facts.words, ON_STUDIO],
    gives: [ON_STUDIO, facts.words],
  });

export const sendsThere = (ask: Ask) =>
  chats.step(`Sends “${ask.prompt}” there`, {
    about: ask.about,
    do: [
      Act.on(studio.machine, accounts.do.Answer({ parts: ask.answer })),
      press('Start a chat'),
      Act.waitFor(text(ask.ends)),
    ],
    to: inChat(ask),
    needs: [ON_STUDIO],
    gives: [facts.chat(ask)],
  });
