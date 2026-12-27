import { Schema } from 'effect';
import { Locator, Scene } from '@kestack/kabuki/fake';
import { ConnectUi } from '../index.ts';

const scene = Scene.for(ConnectUi);

const button = (name: string) => Locator.role('button', { name });

const publishes = (name: string) =>
  Scene.control('published', 'PublishConnect', { name });

const check = scene.click(button('Check the release'));

const screens = Locator.text('Connect’s screens go here');

const broken = Locator.text('Connect couldn’t open');

const Reloads = Schema.Struct({ reloads: Schema.Int });

const reloads = (world: { readonly [fake: string]: unknown }) =>
  Schema.decodeUnknownSync(Reloads)(world['page']).reloads;

export const withoutComputer = [
  scene('a first Computer signs in, and Connect opens by itself', {
    steps: [
      Scene.control('elsewhere', 'ConnectComputer', {
        email: 'ada@kestack.test',
      }),
    ],
    expect: ({ state }) => state._tag === 'Shown',
    see: [screens],
  }),
  scene('Cloud can’t be reached while it waits', {
    steps: [Scene.control('net', 'Cut', { host: 'cloud.test' })],
    see: [
      Locator.role('status').hasText('Cloud can’t be reached. Trying again.'),
      Locator.text('Your first Computer goes here'),
    ],
  }),
];

export const withConnect = [
  scene('Ada updates on another device, and her Connect here notices', {
    about: 'The page reloads into the Connect the account moved to.',
    steps: [
      publishes('second'),
      Scene.control('elsewhere', 'Update', {
        email: 'ada@kestack.test',
      }),
      check,
    ],
    expect: ({ state }, world) =>
      state._tag === 'Shown' && reloads(world) === 1,
    see: [screens],
  }),
  scene('the screens break while they are open', {
    steps: [scene.click(button('Break these screens'))],
    expect: ({ state }) => state._tag === 'Failed',
    see: [broken, Locator.text('Error: These screens broke')],
    next: [
      scene('tries again', {
        steps: [scene.click(button('Try again'))],
        expect: ({ state }) => state._tag === 'Shown',
        see: [screens],
      }),
    ],
  }),
  scene('another Connect is published, and the screens break', {
    about: 'A Connect that cannot open can still be left for a newer one.',
    steps: [
      publishes('second'),
      check,
      scene.click(button('Break these screens')),
    ],
    see: [broken, button('Update Connect')],
    next: [
      scene('updates, and the new screens open', {
        steps: [scene.click(button('Update Connect'))],
        expect: ({ state }) => state._tag === 'Shown',
        see: [screens],
      }),
      scene('the new screens can’t be downloaded, and updates', {
        steps: [
          Scene.control('downloads', 'BreakDownloads', {}),
          scene.click(button('Update Connect')),
        ],
        expect: ({ state }) => state._tag === 'Failed',
        see: [broken, Locator.text('The file broke off')],
        next: [
          scene('downloads work again, and tries again', {
            steps: [
              Scene.control('downloads', 'MendDownloads', {}),
              scene.click(button('Try again')),
            ],
            expect: ({ state }) => state._tag === 'Shown',
            see: [screens],
          }),
          scene('a third is published, tries again, and updates', {
            steps: [
              publishes('third'),
              scene.click(button('Try again')),
              Scene.control('downloads', 'MendDownloads', {}),
              scene.click(button('Update Connect')),
            ],
            expect: ({ state }) => state._tag === 'Shown',
            see: [screens],
          }),
        ],
      }),
    ],
  }),
];
