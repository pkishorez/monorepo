import { Schema } from 'effect';
import { Locator, Scene } from '@kestack/kabuki/fake';
import { Computers, onlineComputers } from '../index.ts';

const scene = Scene.for(Computers);

const ConnectProcess = Schema.Struct({
  running: Schema.NullOr(Schema.String),
  starts: Schema.Finite,
});

export const connectProcess = (world: { readonly [fake: string]: unknown }) =>
  Schema.decodeUnknownSync(ConnectProcess)(world['connectProcess']);

export const scenes = [
  scene('says hello to Ada-MacBook', {
    expect: (computers) => onlineComputers(computers).length === 1,
    see: [Locator.text('Hello from Ada-MacBook')],
    next: [
      scene('Connect crashes, and the Launcher starts it again', {
        steps: [Scene.control('connectProcess', 'Crash', {})],
        expect: (_, world) => {
          const { running, starts } = connectProcess(world);
          return running !== null && starts === 2;
        },
        see: [Locator.text('Hello from Ada-MacBook')],
      }),
    ],
  }),
];
