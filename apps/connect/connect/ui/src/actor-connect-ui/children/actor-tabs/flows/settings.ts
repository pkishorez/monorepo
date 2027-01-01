import { Act, Locator } from '@kestack/kabuki/fake';
import { codingAgents, macbook } from '../../../../fakes/index.ts';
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

const { label, role, text } = Locator;

const onOpus = ({ prompt }: Chat) => `Opus in “${prompt}”`;

const onOldModel = ({ prompt }: Chat) => `the old model in “${prompt}”`;

export const CLAUDE_ON_OPUS = 'a Claude that uses Opus';

const withoutTodos = ({ prompt }: Chat) => `no Todos in “${prompt}”`;

const GONE = 'no Opus any more';

export const CHANGED = [CLAUDE_ON_OPUS, facts.codex, facts.antigravity];

const turnsTodos = Act.click(role('switch', { name: 'Todos' }));

export const picks = (name: string) => Act.click(role('radio', { name }));

export const AUTOMATIC = 'Claude, Sonnet';

export const ON_OPUS = 'Claude, Opus';

export const newChatUses = (what: string) => `A new chat uses: ${what}`;

const newChatMayUse = (what: string) => `A new chat may use: ${what}`;

const chatUses = (what: string) => `This chat uses: ${what}`;

const chatMayUse = (what: string) => `This chat may use: ${what}`;

export const looksAtTab = (name: string) => Act.click(role('tab', { name }));

const looksAt = (agent: string) => [
  press('Computers'),
  Act.click(role('heading', { name: 'Agents' })),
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
  see: [button(newChatMayUse('Todos'))],
  unless: [...AWAY, ...CHANGED],
  gives: [facts.todos],
});

export const leavesTodosOutAndAsks = (ask: Ask) => {
  const { to, see, needs, unless, gives, do: asking } = asks(ask);
  return chats.step(`Leaves Todos out, and asks “${ask.prompt}”`, {
    about: ask.about,
    do: [
      press(newChatMayUse('Todos')),
      turnsTodos,
      goesBack,
      Act.waitFor(button(newChatMayUse('no Apps'))),
      ...asking,
    ],
    to,
    see,
    needs: [...needs, facts.todos],
    unless: [...unless, ...CHANGED],
    gives: [...gives, withoutTodos(ask)],
  });
};

export const letsTodosIn = (chat: Chat) =>
  inChat(chat).step('Lets it use Todos after all', {
    do: [press(chatMayUse('no Apps')), turnsTodos, goesBack],
    see: [button(chatMayUse('Todos'))],
    unless: AWAY,
    ends: [withoutTodos(chat)],
  });

export const picksOpusAndAsks = (ask: Ask) => {
  const { to, see, needs, unless, gives, do: asking } = asks(ask);
  return chats.step(`Picks Opus, and asks “${ask.prompt}”`, {
    about: ask.about,
    do: [
      press(newChatUses(AUTOMATIC)),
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
      onMacbook(codingAgents.do.TakeModelAway({ ...CLAUDE, model: 'opus' })),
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
    do: [press('Pick another'), picks('Claude, Automatic'), goesBack],
    see: [button('Pick another').absent(), button(chatUses(AUTOMATIC))],
    unless: AWAY,
    ends: [onOpus(chat), facts.noModel(chat)],
  });

export const setsClaudeToOpus = (chat: Chat) =>
  chats.step('Sets Claude to Opus for new chats', {
    do: [
      ...looksAt('Claude'),
      press('Model, Automatic'),
      press('Opus'),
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

export const addsCodex = chats.step('Picks Codex for new chats', {
  do: [
    onMacbook(
      codingAgents.do.SignIn({
        home: '/Users/ada/.codex',
        account: 'ada@kestack.dev',
        plan: 'Plus',
      }),
    ),
    ...looksAt('Codex'),
    Act.waitFor(text('Usage')),
    goesBack,
    press('Assistant'),
    press(newChatUses(AUTOMATIC)),
    looksAtTab('Codex'),
    picks('Codex, Automatic'),
    Act.waitFor(role('radiogroup', { name: 'Web search' })),
    goesBack,
  ],
  see: [button(newChatUses('Codex, GPT'))],
  unless: [...AWAY, ...CHANGED, facts.todos],
  gives: [facts.codex],
});

export const addsAntigravity = chats.step(
  'Adds Antigravity, and picks it for new chats',
  {
    do: [
      press('Computers'),
      press('Add an agent'),
      Act.click(text('Antigravity')),
      press('Sign in'),
      press('Enter the code'),
      Act.type(label('Code'), 'right'),
      press('Sign in'),
      Act.waitFor(text('Usage')),
      goesBack,
      press('Assistant'),
      press(newChatUses(AUTOMATIC)),
      looksAtTab('Antigravity'),
      picks('Antigravity, Automatic'),
      goesBack,
    ],
    see: [button(newChatUses('Antigravity, Gemini Pro'))],
    unless: [...AWAY, ...CHANGED, facts.todos],
    gives: [facts.antigravity],
  },
);
