import { Locator, Scene } from '@kestack/kabuki/fake';
import { Todos } from '../index.ts';

const scene = Scene.for(Todos);

const MACBOOK = { computerId: 'ada-macbook' };
const MINI = { computerId: 'ada-mini' };

const button = (name: string) => Locator.role('button', { name });

const row = (name: string) => Locator.role('checkbox', { name });

const title = Locator.role('textbox', { name: 'What to do' });

const nothingToDo = Locator.text('Nothing to do');

const onBoth = [
  scene.click(button('Add')),
  scene.type(title, 'Buy milk'),
  scene.click(Locator.role('radio', { name: 'Ada-Mini' })),
  scene.click(button('Add todo')),
];

export const scenes = [
  scene.opens('Opens Todos on two Computers', {
    see: [nothingToDo, button('Todos'), Locator.text('All Computers')],
    next: [
      scene('opens the dialog', {
        steps: [scene.click(button('Add'))],
        expect: ({ _tag }) => _tag === 'Adding',
        see: [
          title,
          Locator.role('radio', { name: 'Ada-MacBook' }),
          Locator.role('radio', { name: 'Ada-Mini' }),
        ],
        next: [
          scene('closes it', {
            steps: [scene.click(button('Cancel'))],
            expect: ({ _tag }) => _tag === 'Listing',
            see: [nothingToDo],
            next: [
              scene('opens it again, and presses Back on the phone', {
                steps: [
                  scene.click(button('Add')),
                  Scene.control('connect', 'PressBack', {}),
                ],
                expect: ({ _tag }) => _tag === 'Listing',
                see: [nothingToDo],
              }),
            ],
          }),
          scene('adds without picking a Computer', {
            about: 'The first Computer that can be reached is picked already.',
            steps: [
              scene.type(title, 'Buy milk'),
              scene.click(button('Add todo')),
            ],
            see: [row('Buy milk'), Locator.text('Ada-MacBook')],
          }),
          scene('both Computers go away', {
            steps: [
              Scene.control('connect', 'GoAway', MACBOOK),
              Scene.control('connect', 'GoAway', MINI),
            ],
            see: [Locator.text('No Computer can be reached to keep it.')],
          }),
        ],
      }),
      scene('opens the title, and presses Back on the phone', {
        steps: [
          scene.click(button('Todos')),
          Scene.control('connect', 'PressBack', {}),
        ],
        expect: ({ _tag }) => _tag === 'Listing',
        see: [button('Ada-MacBookOnline').absent()],
      }),
      scene('adds Buy milk to Ada-Mini', {
        steps: onBoth,
        see: [row('Buy milk'), Locator.text('Ada-Mini')],
        next: [
          scene('ticks it', {
            steps: [scene.click(row('Buy milk'))],
            expect: ({ data }) =>
              data?.todos?.value?.some(
                ({ read }) =>
                  read._tag === 'Success' &&
                  read.value.some(
                    ({ done, $sync }) => done && $sync.status === 'synced',
                  ),
              ) === true,
            next: [
              scene('asks to delete it', {
                steps: [scene.click(button('Delete Buy milk'))],
                see: [Locator.text('Delete this todo?'), row('Buy milk')],
                next: [
                  scene('deletes it', {
                    steps: [scene.click(button('Delete'))],
                    see: [nothingToDo],
                  }),
                  scene('presses Back on the phone', {
                    steps: [Scene.control('connect', 'PressBack', {})],
                    expect: ({ _tag }) => _tag === 'Listing',
                    see: [row('Buy milk')],
                  }),
                ],
              }),
            ],
          }),
          scene('Ada-Mini goes away', {
            steps: [Scene.control('connect', 'GoAway', MINI)],
            see: [
              row('Buy milk').disabled(),
              button('Delete Buy milk').disabled(),
              Locator.text('Can’t reach Ada-Mini'),
            ],
            next: [
              scene('adds with no Computer to pick', {
                steps: [
                  scene.click(button('Add')),
                  scene.type(title, 'Call Ben'),
                ],
                see: [Locator.role('radiogroup').absent()],
              }),
              scene('Ada-Mini comes back, and ticks it', {
                steps: [
                  Scene.control('connect', 'ComeBack', MINI),
                  scene.click(row('Buy milk')),
                ],
                expect: ({ data }) =>
                  data?.todos?.value?.some(
                    ({ read }) =>
                      read._tag === 'Success' &&
                      read.value.some(
                        ({ done, $sync }) => done && $sync.status === 'synced',
                      ),
                  ) === true,
              }),
              scene('Ada-MacBook goes away too', {
                steps: [Scene.control('connect', 'GoAway', MACBOOK)],
                see: [row('Buy milk').disabled(), button('Add').disabled()],
              }),
            ],
          }),
          scene('shows only Ada-MacBook', {
            steps: [
              scene.click(button('Todos')),
              scene.click(button('Ada-MacBookOnline')),
            ],
            expect: ({ _tag }) => _tag === 'Listing',
            see: [nothingToDo, Locator.text('Ada-MacBook')],
          }),
        ],
      }),
      scene('a change is sent to a Computer that just went away', {
        steps: [
          Scene.control('connect', 'GoAway', MINI),
          scene.send({ _tag: 'DeleteOpened', ...MINI, todoId: 'gone' }),
          scene.send({ _tag: 'DeleteConfirmed' }),
        ],
        see: [Locator.role('alert')],
        next: [
          scene('a todo is added to it, and what was written is still there', {
            steps: [
              scene.click(button('Add')),
              scene.type(title, 'Buy milk'),
              scene.send({ _tag: 'AddConfirmed', ...MINI }),
            ],
            expect: ({ state }) =>
              state._tag === 'Adding' && state.problem !== null,
            see: [title.hasValue('Buy milk')],
          }),
        ],
      }),
    ],
  }),
  scene.opens('Opens Todos with no Computer reachable', {
    steps: [
      Scene.control('connect', 'GoAway', MACBOOK),
      Scene.control('connect', 'GoAway', MINI),
    ],
    see: [
      Locator.text('Ada-MacBook and Ada-Mini can’t be reached'),
      button('Add').disabled(),
    ],
    next: [
      scene('Ada-MacBook comes back', {
        steps: [Scene.control('connect', 'ComeBack', MACBOOK)],
        see: [nothingToDo],
      }),
    ],
  }),
];
