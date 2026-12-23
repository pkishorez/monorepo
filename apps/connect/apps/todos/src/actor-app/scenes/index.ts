import { Locator, Scene } from '@kestack/kabuki/fake';
import { App } from '../index.ts';

const scene = Scene.for(App);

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
    see: [nothingToDo, button('All Computers')],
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
              scene('deletes it', {
                steps: [scene.click(button('Delete Buy milk'))],
                see: [nothingToDo],
              }),
            ],
          }),
          scene('Ada-Mini goes away', {
            steps: [Scene.control('connect', 'GoAway', MINI)],
            see: [
              row('Buy milk').disabled(),
              button('Delete Buy milk').disabled(),
              Locator.text('Ada-Mini, can’t be reached'),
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
              scene.click(button('All Computers')),
              scene.click(Locator.text('Ada-MacBook')),
            ],
            see: [nothingToDo, button('Ada-MacBook')],
          }),
        ],
      }),
      scene('a change is sent to a Computer that just went away', {
        steps: [
          Scene.control('connect', 'GoAway', MINI),
          scene.send({ _tag: 'TodoDeleted', ...MINI, todoId: 'gone' }),
        ],
        see: [Locator.role('alert')],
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
