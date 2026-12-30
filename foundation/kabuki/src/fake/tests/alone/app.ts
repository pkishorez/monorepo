import { Context, Effect, Layer, Schema, Stream } from 'effect';
import { Actor } from '../../../core/index.ts';
import { FakeWorld, Scene, Step } from '../../index.ts';
import type { Opening } from '../../types.ts';
import { Accounts, accounts } from '../app.ts';

export class Paper extends Context.Service<
  Paper,
  { readonly sheets: number }
>()('test/Paper') {}

const Mac = Actor.define('Mac', {
  requires: [Accounts],
  input: { name: Schema.String },
  props: { online: Schema.Boolean },
  model: {
    name: Schema.String,
    user: Schema.NullOr(Schema.String),
    printed: Schema.Number,
  },
  message: {
    RemoveAsked: {},
    Renamed: { name: Schema.String },
    Seen: { user: Schema.NullOr(Schema.String) },
  },
  emits: { Removed: { name: Schema.String }, Renamed: { name: Schema.String } },
});
export const MacLive = Mac.build({
  init: ({ name }) => ({ model: { name, user: null, printed: 0 } }),
  workers: {
    follow: {
      run: (self) =>
        Effect.gen(function* () {
          const { changes } = yield* Accounts;
          yield* Stream.runForEach(changes, ({ user }) =>
            self.send({ _tag: 'Seen', user }),
          );
        }),
    },
  },
  on: {
    RemoveAsked: (_, { model }) => ({
      emit: { _tag: 'Removed', name: model.name },
    }),
    Renamed: ({ name }) => ({
      model: { name },
      emit: { _tag: 'Renamed', name },
    }),
    Seen: ({ user }) => ({ model: { user } }),
  },
});

export const Printer = Actor.define('Printer', {
  requires: [Paper],
  model: { sheets: Schema.Number },
  message: { Loaded: { sheets: Schema.Number } },
}).build({
  init: () => ({ model: { sheets: 0 } }),
  workers: {
    load: {
      run: (self) =>
        Effect.gen(function* () {
          const { sheets } = yield* Paper;
          yield* self.send({ _tag: 'Loaded', sheets });
        }),
    },
  },
  on: { Loaded: ({ sheets }) => ({ model: { sheets } }) },
});

const Tray = Actor.define('Tray', {
  state: { Stocked: {}, Empty: {} },
}).build({
  init: () => ({ state: { _tag: 'Stocked' } }),
  states: {
    Stocked: {
      provides: {
        capabilities: [Paper],
        layer: () => Layer.succeed(Paper, { sheets: 3 }),
      },
      children: { printer: Actor.child(Printer) },
    },
    Empty: { children: { printer: Actor.child(Printer) } },
  },
});

const Desk = Actor.define('Desk', {
  model: { macs: Schema.Array(Schema.String) },
  message: { Removed: { name: Schema.String } },
});
export const DeskLive = Desk.build({
  init: () => ({ model: { macs: ['mac'] } }),
  children: {
    macs: Actor.child(MacLive, {
      each: ({ model }) => model.macs,
      input: (_, name) => ({ name }),
      props: () => ({ online: true }),
      emits: { Removed: ({ name }) => ({ _tag: 'Removed', name }) },
    }),
  },
  on: {
    Removed: ({ name }, { model }) => ({
      model: { macs: model.macs.filter((one) => one !== name) },
    }),
  },
});

export const OfficeLive = Actor.define('Office', {}).build({
  children: { desk: Actor.child(DeskLive) },
});

export const mac = Scene.for(MacLive);
export const desk = Scene.for(DeskLive);
export const office = Scene.for(OfficeLive);
export const printer = Scene.for(Printer);
export const tray = Scene.for(Tray);

export const ONLINE = 'Mac:online-as-ada';

export const macScenes = [
  mac.isolated('Online, as Ada', {
    input: { name: 'mac' },
    props: { online: true },
    steps: [Step.control('accounts', 'SignInAs', { name: 'Ada' })],
    expect: (one) => one.model.user === 'Ada',
    next: [
      mac('is removed', {
        steps: [mac.send({ _tag: 'RemoveAsked' })],
        emitted: [{ _tag: 'Removed', name: 'mac' }],
      }),
      mac('goes offline', {
        steps: [mac.props({ online: false })],
        expect: (one) => one.props?.online === false,
      }),
    ],
  }),
  mac('is renamed', {
    steps: [mac.send({ _tag: 'Renamed', name: 'pc' })],
    expect: (one) => one.model.name === 'pc',
  }),
];

export const deskScenes = [
  desk.isolated('With one Mac', {
    expect: (one) => one.children.macs.length === 1,
    next: [desk.child('macs', 'mac', macScenes)],
  }),
  desk('loses its Mac', {
    steps: [desk.send('macs', 'mac', { _tag: 'RemoveAsked' })],
    expect: (one) => one.children.macs.length === 0,
  }),
];

export const officeScenes: ReadonlyArray<Opening> = [
  office.opens('The office opens', {
    steps: [Step.control('accounts', 'SignInAs', { name: 'Ada' })],
    next: [office.child('desk', deskScenes)],
  }),
];

export const officeWorld = (scenes = officeScenes) =>
  FakeWorld.make([accounts], { scenes });
