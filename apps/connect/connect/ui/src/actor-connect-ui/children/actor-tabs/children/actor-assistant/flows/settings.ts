import { Act, Locator } from '@kestack/kabuki/fake';
import { codingAgents, macbook } from '../../../../../../fakes/index.ts';
import {
  button,
  chat,
  chats,
  facts,
  goesBack,
  isHere,
  onMacbook,
  press,
} from './places.ts';

const { label, role, text } = Locator;

export const CLAUDE = { home: '/Users/ada/.claude' };

const OPUS = 'a chat with Opus';

const CODEX = 'Codex for new chats';

const ANTIGRAVITY = 'Antigravity for new chats';

const NO_TODOS = 'no Todos in new chats';

const GONE = 'no Opus any more';

const CHANGED = [OPUS, CODEX, ANTIGRAVITY, NO_TODOS];

const turnsTodos = Act.click(role('switch', { name: 'Todos' }));

const usesOf = (what: string) => `A new chat uses: ${what}`;

const chatUses = (what: string) => `This chat uses: ${what}`;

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
  see: [button(usesOf('Claude · Todos'))],
  unless: [...isHere, ...CHANGED],
  gives: [facts.todos],
});

export const leavesTodosOut = chats.step('Leaves Todos out of new chats', {
  do: [press(usesOf('Claude · Todos')), turnsTodos, goesBack],
  see: [button(usesOf('Claude · no Apps'))],
  needs: [facts.todos],
  unless: [...isHere, ...CHANGED],
  gives: [NO_TODOS],
});

export const letsTodosIn = (title: string) =>
  chat(title).step('Lets it use Todos after all', {
    do: [press(chatUses('Claude · no Apps')), turnsTodos, goesBack],
    see: [button(chatUses('Claude · Todos'))],
    needs: [NO_TODOS],
    unless: isHere,
  });

export const picksOpus = chats.step('Picks Opus for new chats', {
  do: [
    press(usesOf('Claude')),
    press('Model, Automatic'),
    press('Opus'),
    goesBack,
  ],
  see: [button(usesOf('Claude · Opus'))],
  unless: [...isHere, ...CHANGED, facts.todos, GONE],
  gives: [OPUS],
});

export const opusGoes = chats.step('Claude stops offering Opus', {
  do: [
    onMacbook(codingAgents.do.TakeModelAway({ ...CLAUDE, model: 'opus' })),
    ...looksAt('Claude'),
    Act.waitFor(text('Usage')),
    goesBack,
    press('Assistant'),
  ],
  see: [button(usesOf('Claude'))],
  needs: [OPUS],
  unless: isHere,
  gives: [GONE],
});

export const picksAnother = (title: string) =>
  chat(title).step('Picks another model for it', {
    do: [
      press('Pick another'),
      press('Model, opus'),
      press('Automatic'),
      goesBack,
    ],
    see: [button('Pick another').absent(), button(chatUses('Claude'))],
    needs: [GONE],
    unless: isHere,
  });

export const agentTakesOpus = chats.step(
  'Gives Claude another model, on its own page',
  {
    do: [
      ...looksAt('Claude'),
      press('Model, Automatic'),
      press('Opus'),
      goesBack,
      press('Assistant'),
    ],
    see: [button(usesOf('Claude · Opus'))],
    unless: [...isHere, ...CHANGED, facts.todos],
    gives: [OPUS],
  },
);

export const opensUnchanged = (title: string) =>
  chats.step(`Opens “${title}”, which still has its own model`, {
    do: [Act.click(text(title))],
    to: chat(title),
    see: [button(chatUses('Claude'))],
    needs: [facts.chat(title), OPUS],
  });

export const addsCodex = chats.step(
  'Codex is signed in to, and you pick it for new chats',
  {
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
      press(usesOf('Claude')),
      press('Agent, Claude'),
      press('Codex'),
      Act.waitFor(button('Web search, Automatic')),
      goesBack,
    ],
    see: [button(usesOf('Codex'))],
    unless: [...isHere, ...CHANGED, facts.todos],
    gives: [CODEX],
  },
);

export const addsAntigravity = chats.step(
  'Adds Antigravity, signs in to it, and picks it for new chats',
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
      press(usesOf('Claude')),
      press('Agent, Claude'),
      press('Antigravity'),
      goesBack,
    ],
    see: [button(usesOf('Antigravity'))],
    unless: [...isHere, ...CHANGED, facts.todos],
    gives: [ANTIGRAVITY],
  },
);
