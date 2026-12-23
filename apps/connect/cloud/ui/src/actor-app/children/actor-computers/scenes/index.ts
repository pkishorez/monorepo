import { Schema } from 'effect';
import { Locator, Scene } from '@kestack/kabuki/fake';
import { Computers, onlineComputers } from '../index.ts';

const scene = Scene.for(Computers);

const ConnectProcess = Schema.Struct({
  running: Schema.NullOr(Schema.String),
  starts: Schema.Finite,
});

export const connectProcess = (
  world: { readonly [fake: string]: unknown },
  computer: string,
) =>
  Schema.decodeUnknownSync(ConnectProcess)(world[`${computer}.connectProcess`]);

export const scenes = [
  scene('says hello to Ada-MacBook', {
    expect: (computers) => onlineComputers(computers).length === 1,
    see: [Locator.text('Hello from Ada-MacBook')],
    next: [
      scene('Connect crashes, and the Launcher starts it again', {
        steps: [Scene.control('ada-macbook.connectProcess', 'Crash', {})],
        expect: (_, world) => {
          const { running, starts } = connectProcess(world, 'ada-macbook');
          return running !== null && starts === 2;
        },
        see: [Locator.text('Hello from Ada-MacBook')],
      }),
      scene('Cloud publishes Connect 1.1.0', {
        steps: [
          Scene.control('published', 'PublishConnect', { version: '1.1.0' }),
        ],
        see: [Locator.text('New: Connect 1.1.0')],
        next: [
          scene('presses Update', {
            steps: [scene.click(Locator.role('button', { name: 'Update' }))],
            expect: (_, world) =>
              connectProcess(world, 'ada-macbook').running?.includes(
                '1.1.0',
              ) === true,
            see: [Locator.text('Hello from Ada-MacBook')],
          }),
        ],
      }),
      scene('stops Ada-MacBook', {
        steps: [
          scene.click(Locator.role('button', { name: 'Stop Ada-MacBook' })),
        ],
        expect: (_, world) =>
          connectProcess(world, 'ada-macbook').running === null,
        see: [Locator.text('Stopped. Its Apps and their data are kept.')],
        next: [
          scene('starts it again', {
            steps: [
              scene.click(
                Locator.role('button', { name: 'Start Ada-MacBook' }),
              ),
            ],
            expect: (_, world) =>
              connectProcess(world, 'ada-macbook').running !== null,
            see: [Locator.text('Hello from Ada-MacBook')],
          }),
          scene('removes it', {
            steps: [
              scene.click(
                Locator.role('button', { name: 'Remove Ada-MacBook' }),
              ),
            ],
            see: [Locator.text('Ada-MacBook').absent()],
          }),
        ],
      }),
    ],
  }),
];
