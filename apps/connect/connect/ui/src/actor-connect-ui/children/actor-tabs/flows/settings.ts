import { Act, Locator } from '@kestack/kabuki/fake';
import { accounts, macbook } from '../../../../fakes/index.ts';
import type { Ask } from './asks.ts';
import {
  AWAY,
  button,
  CLAUDE,
  chats,
  facts,
  goesBack,
  inChat,
  onMacbook,
  press,
} from './places.ts';
import type { Chat } from './places.ts';
import { asks } from './talking.ts';

const { role, text } = Locator;

const onOpus = ({ prompt }: Chat) => `Opus in “${prompt}”`;

const onOldModel = ({ prompt }: Chat) => `the old model in “${prompt}”`;

export const CLAUDE_ON_OPUS = 'Opus for new chats';

const GONE = 'no Opus any more';

export const CHANGED = [CLAUDE_ON_OPUS, facts.chatGpt];

export const picks = (name: string) => Act.click(role('radio', { name }));

export const AUTOMATIC = 'Claude, Sonnet';

export const ON_OPUS = 'Claude, Opus';

export const newChatUses = (what: string) => `A new chat uses: ${what}`;

const chatUses = (what: string) => `This chat uses: ${what}`;

export const looksAtTab = (name: string) => Act.click(role('tab', { name }));

const looksAt = (agent: string) => [
  press('Computers'),
  Act.click(role('heading', { name: 'Accounts' })),
  Act.click(text(agent)),
];

export const addsTodos = chats.step('Adds Todos to the Computer', {
  do: [
    press('Computers'),
    press(`Add an App to ${macbook.name}`),
    press('Add Todos'),
    Act.waitFor(button(`Todos on ${macbook.name}`)),
    press('Assistant'),
  ],
  see: [button(newChatUses(AUTOMATIC))],
  unless: [...AWAY, ...CHANGED],
  gives: [facts.todos],
});

export const picksOpusAndAsks = (ask: Ask) => {
  const { to, see, needs, unless, gives, do: asking } = asks(ask);
  return chats.step(`Picks Opus, and asks “${ask.prompt}”`, {
    about: ask.about,
    do: [
      press(newChatUses(AUTOMATIC)),
      looksAtTab('Claude'),
      picks('Claude, Opus'),
      goesBack,
      Act.waitFor(button(newChatUses(ON_OPUS))),
      ...asking,
    ],
    to,
    see,
    needs,
    unless: [...unless, ...CHANGED, facts.todos, GONE],
    gives: [...gives, onOpus(ask)],
  });
};

export const opusGoes = (chat: Chat) =>
  chats.step(`Claude stops offering Opus, which “${chat.prompt}” uses`, {
    do: [
      onMacbook(accounts.do.TakeModelAway({ ...CLAUDE, model: 'opus' })),
      ...looksAt('Claude'),
      Act.waitFor(text('Usage')),
      goesBack,
      press('Assistant'),
    ],
    see: [button(newChatUses(AUTOMATIC))],
    needs: [onOpus(chat)],
    unless: [...AWAY, CLAUDE_ON_OPUS],
    gives: [GONE, facts.noModel(chat)],
  });

export const picksAnother = (chat: Chat) =>
  inChat(chat).step('Picks another model for it', {
    do: [press('Pick another'), picks('Claude, Sonnet'), goesBack],
    see: [button('Pick another').absent(), button(chatUses(AUTOMATIC))],
    unless: AWAY,
    ends: [onOpus(chat), facts.noModel(chat)],
  });

export const startsNewOnesWithOpus = (chat: Chat) =>
  chats.step('Makes Opus the first Favourite, on the page of the models', {
    do: [
      press('Computers'),
      Act.click(text('Favourite models')),
      press('Sonnet in Favourites'),
      press('Opus in Favourites'),
      looksAtTab('Favourites'),
      press('Opus, Claude · Automatic'),
      press('Start new chats with it'),
      goesBack,
      press('Assistant'),
    ],
    see: [button(newChatUses(ON_OPUS))],
    needs: [facts.chat(chat)],
    unless: [...AWAY, ...CHANGED, facts.todos, onOpus(chat), GONE],
    gives: [CLAUDE_ON_OPUS, onOldModel(chat)],
  });

export const opensOnItsOldModel = (chat: Chat) =>
  chats.step(`Opens “${chat.prompt}”, which kept its model`, {
    do: [Act.click(text(chat.prompt))],
    to: inChat(chat),
    see: [button(chatUses(AUTOMATIC))],
    needs: [onOldModel(chat)],
  });

export const addsChatGpt = chats.step('Adds ChatGPT, and picks it', {
  do: [
    press('Computers'),
    press('Add an account'),
    press('ChatGPT'),
    press('Sign in'),
    Act.waitFor(text('ABCD-12345')),
    onMacbook(
      accounts.do.SignIn({
        account: 'openai',
        email: 'ada@kestack.dev',
        plan: 'Plus',
      }),
    ),
    Act.waitFor(text('Usage')),
    goesBack,
    press('Assistant'),
    press(newChatUses(AUTOMATIC)),
    looksAtTab('ChatGPT'),
    picks('ChatGPT, GPT'),
    goesBack,
  ],
  see: [button(newChatUses('ChatGPT, GPT'))],
  unless: [...AWAY, ...CHANGED, facts.todos],
  gives: [facts.chatGpt],
});
