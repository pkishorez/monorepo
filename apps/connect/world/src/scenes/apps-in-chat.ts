import {
  adds,
  button,
  computerIn,
  computers,
  device,
  press,
  pressText,
  says,
  scene,
  starts,
  text,
} from './shared.ts';
import { Locator } from '@kestack/kabuki/fake';
import type { World } from './shared.ts';
import type { Computer } from '../fakes/index.ts';

const ADA = 'Ada-MacBook';

const MINI = 'Ada-Mini';

const DELETE = 'Delete “Milk”?';

const REFUSED =
  'The User said no, so nothing was changed. Do not ask again unless they bring it up.';

const KEPT_OUT =
  'The User keeps this chat from using todos. Go on without it, and say so.';

const AWAY = 'Ada-Mini is away, so nothing was read or changed there. Say so.';

const WHICH = `Say onComputer: one of ${ADA}, ${MINI}.`;

const use = (tool: string, input: object = {}) =>
  `Use todos_${tool} ${JSON.stringify(input)}`;

const MILK = {
  list: 'inbox',
  title: 'Milk',
  done: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  todoId: 'milk',
};

const added = text(JSON.stringify(MILK));

const addsMilk = (where: object = {}) => {
  const { todoId, title, createdAt } = MILK;
  return use('add_todo', { todoId, title, createdAt, ...where });
};

const listed = text(JSON.stringify({ rows: [MILK], total: 1 }));

const deletesMilk = (where: object = {}) =>
  use('delete_todo', { todoId: 'milk', askFirst: DELETE, ...where });

const showsMilk = (where: object = {}) =>
  use('show_todos', { todoIds: ['milk'], ...where });

const chat = Locator.role('log');

const GONE = text('This todo isn’t there any more.');

const card = button('Milk');

const opensTheCard = scene.click(card);

const milkIsOpen = [text('Milk'), button('Delete Milk'), chat.absent()];

const nothing = text(JSON.stringify({ rows: [], total: 0 }));

const switchesTodos = pressText('What to do, kept on your own Computer');

const runsTodos = (computer: Computer) => (_: unknown, world: World) =>
  computerIn(world, computer).runs.includes('todos');

const withTheCard = [
  scene('opens it', {
    steps: [opensTheCard],
    see: milkIsOpen,
    next: [
      scene('goes to the Assistant, and is in the same chat', {
        steps: [press('Assistant')],
        see: [chat, card],
      }),
      scene('presses Back on the phone, and is in the App itself', {
        steps: [device.pressesBack],
        see: [button('Delete Milk'), chat.absent()],
        next: [
          scene('presses it again, and is not in the chat either', {
            steps: [device.pressesBack],
            see: [button('More for Ada-MacBook'), chat.absent()],
          }),
        ],
      }),
      scene('deletes it there, and stays in the list', {
        steps: [press('Delete Milk'), press('Delete')],
        see: [text('Nothing to do'), GONE.absent(), chat.absent()],
        next: [
          scene('opens it once more from the chat, and it is gone', {
            steps: [press('Assistant'), opensTheCard],
            see: [GONE, chat.absent()],
          }),
        ],
      }),
    ],
  }),
  scene('has one shown that is not there', {
    steps: says(use('show_todos', { todoIds: ['bread'] })),
    see: [text('None has such a todoId')],
  }),
];

const beforeItDeletes = [
  scene('says yes', {
    steps: [press('Delete')],
    see: [text(DELETE).absent(), button('Send reply')],
    next: [
      scene('asks what is left', {
        steps: says(use('list_todos')),
        see: [nothing],
      }),
    ],
  }),
  scene('says no', {
    steps: [press('Keep')],
    see: [text(REFUSED), text(DELETE).absent()],
  }),
  scene('stops it instead', {
    steps: [press('Stop the Assistant')],
    see: [text('Stopped.'), text(DELETE).absent()],
    next: [
      scene('asks again, and is asked again', {
        steps: says(deletesMilk()),
        see: [text(DELETE), button('Delete')],
      }),
    ],
  }),
];

const withoutTodos = [
  scene('allows it', {
    steps: [press('Allow')],
    see: [listed, button('This chat uses Claude · Todos')],
  }),
  scene('does not', {
    steps: [press('Not now')],
    see: [text(KEPT_OUT), button('This chat uses Claude · no Apps')],
  }),
  scene('goes back, and the list says it waits', {
    steps: [device.pressesBack],
    see: [text('Waiting for your answer')],
  }),
];

const withMilk = [
  scene('has it deleted, and is asked first', {
    steps: says(deletesMilk()),
    see: [text(DELETE), text('From Todos'), button('Stop the Assistant')],
    next: beforeItDeletes,
  }),
  scene('switches Todos off in this chat, and asks for it after all', {
    steps: [
      press('This chat uses Claude · Todos'),
      switchesTodos,
      press('Done'),
      ...says(use('list_todos')),
    ],
    see: [text('Let this chat use Todos?')],
    next: withoutTodos,
  }),
  scene('has it shown, as a card', {
    steps: says(showsMilk()),
    see: [card, text(`On ${ADA}`).absent()],
    next: withTheCard,
  }),
];

const onBoth = [
  scene('the other goes away', {
    steps: [
      computers.goOffline(MINI),
      ...says(use('list_todos', { onComputer: MINI })),
    ],
    see: [text(AWAY)],
  }),
  scene('has it deleted there, and is told where', {
    steps: says(deletesMilk({ onComputer: MINI })),
    see: [text(DELETE), text(`From Todos on ${MINI}`)],
    next: [
      scene('says yes, and it is gone there', {
        steps: [
          press('Delete'),
          ...says(use('list_todos', { onComputer: MINI })),
        ],
        see: [nothing],
      }),
    ],
  }),
  scene('looks at this one, which keeps its own', {
    steps: says(use('list_todos', { onComputer: ADA })),
    see: [nothing],
  }),
];

const withTodos = [
  scene('has something added to it', {
    steps: starts(addsMilk()),
    see: [added, button('This chat uses Claude · Todos'), button('Send reply')],
    next: withMilk,
  }),
  scene('starts a chat that does without it', {
    steps: [
      press('A new chat uses Claude · Todos'),
      switchesTodos,
      press('Done'),
      ...starts('Hello'),
    ],
    see: [text('You said: Hello'), button('This chat uses Claude · no Apps')],
    next: [
      scene('goes back, and the next one uses everything again', {
        steps: [device.pressesBack],
        see: [button('A new chat uses Claude · Todos')],
      }),
    ],
  }),
];

export const onAppsInChat = [
  scene('has Todos, and opens the Assistant', {
    steps: [...adds('Todos'), press('Assistant')],
    expect: runsTodos(ADA),
    see: [button('A new chat uses Claude · Todos')],
    next: withTodos,
  }),
  scene('has Todos on two Computers', {
    steps: [
      computers.signIn(MINI),
      ...adds('Todos'),
      press('Connect another Computer'),
      press('I’ve signed in there'),
      ...adds('Todos', MINI),
      press('Assistant'),
    ],
    expect: (now, world) =>
      runsTodos(ADA)(now, world) && runsTodos(MINI)(now, world),
    see: [button(`Assistant, on ${ADA}`)],
    next: [
      scene('has something added on the other', {
        steps: starts(addsMilk({ onComputer: MINI })),
        see: [added, button('Send reply')],
        next: onBoth,
      }),
      scene('has something there shown, as a card', {
        steps: [
          ...starts(addsMilk({ onComputer: MINI })),
          ...says(showsMilk({ onComputer: MINI })),
        ],
        see: [card, text(`On ${MINI}`)],
        next: [
          scene('opens it, and sees where it is', {
            steps: [opensTheCard],
            see: [...milkIsOpen, text(MINI)],
          }),
          scene('opens it while that Computer is away', {
            steps: [computers.goOffline(MINI), opensTheCard],
            see: [text(`This todo shows once ${MINI} is back.`), chat.absent()],
          }),
        ],
      }),
      scene('does not say which, and nothing is added', {
        steps: starts(addsMilk()),
        see: [text(WHICH)],
      }),
    ],
  }),
];
