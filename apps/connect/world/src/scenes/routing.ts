import { Locator } from '@kestack/kabuki/fake';
import {
  ada,
  adds,
  button,
  choose,
  computers,
  device,
  isAt,
  press,
  pressText,
  says,
  scene,
  signIn,
  starts,
  text,
} from './shared.ts';

const ADA = 'Ada-MacBook';

const { pressesBack: back, pressesForward: forward } = device;

const HOME = '/';

const AGENT = /^\/computers\/[^/]+\/agents\/[^/]+$/;

const CHATS = /^\/assistant\/[^/]+$/;

const CHAT = /^\/assistant\/[^/]+\/chats\/[^/]+$/;

const MILK = /^\/apps\/todos\/[^/]+\/Todos\/milk$/;

const settings = Locator.role('heading', { name: 'Settings' });

const chat = Locator.role('log');

const theComputers = button(`More for ${ADA}`);

const milk = button('Delete Milk');

const hasMilkShown = [
  ...adds('Todos'),
  press('Assistant'),
  ...starts('Use todos_add_todo {"todoId":"milk","title":"Milk"}'),
  ...says('Use todos_show_todos {"todoIds":["milk"]}'),
];

const inAChat = [
  scene('goes Back to the chats, and Forward to the chat', {
    steps: [back],
    see: [text('Hello'), chat.absent()],
    expect: isAt(CHATS),
    next: [
      scene('goes Forward', {
        steps: [forward],
        see: [chat],
        expect: isAt(CHAT),
      }),
    ],
  }),
  scene('closes the chat by its button, and Forward opens it again', {
    steps: [press('Close'), forward],
    see: [chat],
    expect: isAt(CHAT),
  }),
  scene('goes to Computers, and the Assistant is where it was', {
    steps: [press('Computers'), press('Assistant')],
    see: [chat],
    expect: isAt(CHAT),
    next: [
      scene('goes Back twice, up and not to what was open before', {
        steps: [back, back],
        see: [theComputers],
        expect: isAt(HOME),
      }),
    ],
  }),
];

const inTheComputers = [
  scene('opens Settings', {
    steps: [press(`Accounts. Signed in as ${ada.email}`), choose('Settings')],
    see: [settings],
    expect: isAt('/settings'),
    next: [
      scene('goes Back', {
        steps: [back],
        see: [settings.absent(), theComputers],
        expect: isAt(HOME),
        next: [
          scene('goes Forward', {
            steps: [forward],
            see: [settings],
            expect: isAt('/settings'),
          }),
        ],
      }),
    ],
  }),
  scene('opens an agent of a Computer', {
    steps: [press(ADA), pressText('Claude')],
    see: [text('ada@kestack.dev · Max')],
    expect: isAt(AGENT),
    next: [
      scene('goes Back until there is nothing above', {
        steps: [back, back, back],
        see: [theComputers],
        expect: isAt(HOME),
        next: [
          scene('goes Forward all the way', {
            steps: [forward, forward, forward],
            see: [text('ada@kestack.dev · Max')],
            expect: isAt(AGENT),
          }),
        ],
      }),
    ],
  }),
  scene('starts a chat', {
    steps: [press('Assistant'), ...starts('Hello')],
    see: [text('You said: Hello')],
    expect: isAt(CHAT),
    next: inAChat,
  }),
];

const inAnApp = [
  scene('adds Todos, and opens it', {
    steps: [...adds('Todos'), press('Todos')],
    see: [text('Nothing to do')],
    expect: isAt('/apps/todos'),
    next: [
      scene('removes it, so its address is gone too', {
        steps: [
          press('Computers'),
          press(`Todos on ${ADA}`),
          press(`Remove from ${ADA}`),
          forward,
        ],
        see: [theComputers],
        expect: isAt(HOME),
      }),
    ],
  }),
  scene('opens a todo from a chat', {
    steps: [...hasMilkShown, press('Milk')],
    see: [milk],
    expect: isAt(MILK),
    next: [
      scene('goes Back to the whole list', {
        steps: [back],
        see: [milk],
        expect: isAt('/apps/todos'),
        next: [
          scene('goes Forward to the todo', {
            steps: [forward],
            see: [milk],
            expect: isAt(MILK),
          }),
        ],
      }),
      scene('deletes it, and stays in the list', {
        steps: [press('Delete Milk'), press('Delete')],
        see: [text('Nothing to do')],
        expect: isAt('/apps/todos'),
      }),
    ],
  }),
  scene('fills the screen in Notes, at the same address', {
    steps: [...adds('Notes'), press('Notes'), press('Fill the screen')],
    see: [button('Leave the full screen')],
    expect: isAt('/apps/notes'),
    next: [
      scene('goes Back out of the full screen, and then up', {
        steps: [back, back],
        see: [theComputers],
        expect: isAt(HOME),
      }),
    ],
  }),
];

const opensAsAda = {
  steps: [signIn.already(ada), computers.signIn(ADA)],
  see: [button('Assistant')],
};

const byALink = (address: string) => [
  device.opensLink(address),
  ...opensAsAda.steps,
];

const isHome = { see: [theComputers], expect: isAt(HOME) };

export const routing = [
  scene.opens('Opens Connect to go Back and Forward', {
    ...opensAsAda,
    next: inTheComputers,
  }),
  scene.opens('Opens Connect to go Back and Forward in its Apps', {
    ...opensAsAda,
    next: inAnApp,
  }),
  scene.opens('Opens a link to Settings', {
    steps: byALink('/settings'),
    see: [settings],
    expect: isAt('/settings'),
    next: [
      scene('goes Back, up to the Computers', { steps: [back], ...isHome }),
    ],
  }),
  scene.opens('Opens a link to the Assistant', {
    steps: byALink('/assistant'),
    see: [text('What can I do for you?')],
    expect: isAt('/assistant'),
  }),
  scene.opens('Opens a link to a chat on a Computer that is gone', {
    steps: byALink('/assistant/gone/chats/gone'),
    see: [text('What can I do for you?'), chat.absent()],
    expect: isAt('/assistant'),
  }),
  scene.opens('Opens a link to a Computer that is gone', {
    steps: byALink('/computers/gone/agents/claude'),
    ...isHome,
  }),
  scene.opens('Opens a link to an App that is not there', {
    steps: byALink('/apps/todos/gone/Todos/milk'),
    ...isHome,
  }),
  scene.opens('Opens a link to nothing', {
    steps: byALink('/nowhere/at/all'),
    ...isHome,
  }),
  scene.opens('Opens a link to Settings, signed out', {
    steps: [device.opensLink('/settings')],
    see: [button('Continue with Google'), settings.absent()],
    next: [
      scene('signs in, and is there', {
        steps: [
          press('Continue with Google'),
          signIn.answer(ada),
          computers.signIn(ADA),
        ],
        see: [settings],
        expect: isAt('/settings'),
      }),
    ],
  }),
];
