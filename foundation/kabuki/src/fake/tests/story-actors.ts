import { Effect, Schema } from 'effect';
import { Actor, Command } from '../../core/index.ts';

const Computer = Actor.define('Computer', {
  input: { name: Schema.String },
  props: { locked: Schema.Boolean },
  model: { name: Schema.String },
  emits: { RemoveClicked: {}, Waved: {} },
}).build({ init: ({ name }) => ({ model: { name } }) });

const Profile = Actor.define('Profile', {
  emits: { SignOutClicked: {} },
}).build({});

const Name = Schema.String.annotate({ examples: ['Mac', 'PC'] });

export const notify = Command.make('notify', {
  args: { name: Schema.String },
  run: () => Effect.succeed({ _tag: 'Noticed' as const }),
});

export const Account = Actor.define('Account', {
  input: { email: Schema.String },
  props: { verified: Schema.Boolean },
  state: { Idle: {}, Removing: { name: Schema.String } },
  model: {
    email: Schema.String,
    computers: Schema.Array(Schema.String),
    notices: Schema.Number,
  },
  message: {
    RemoveAsked: { name: Name },
    Removed: { name: Name },
    Noticed: {},
    SignOutAsked: {},
    Broke: {},
  },
  emits: { SignedOut: {} },
}).build({
  init: ({ email }) => ({
    state: { _tag: 'Idle' },
    model: { email, computers: ['Mac', 'PC'], notices: 0 },
  }),
  children: {
    computers: Actor.child(Computer, {
      each: ({ model }) => model.computers,
      input: (_, name) => ({ name }),
      props: ({ props }) => ({ locked: !props.verified }),
      emits: {
        RemoveClicked: (_, name) => ({ _tag: 'RemoveAsked', name }),
      },
    }),
    profile: Actor.child(Profile, {
      emits: { SignOutClicked: () => ({ _tag: 'SignOutAsked' }) },
    }),
  },
  on: {
    SignOutAsked: () => ({ emit: { _tag: 'SignedOut' } }),
    Noticed: (_, { model }) => ({ model: { notices: model.notices + 1 } }),
    Broke: () => {
      throw new Error('it broke');
    },
  },
  states: {
    Idle: {
      on: {
        RemoveAsked: ({ name }, { props }) =>
          props.verified ? { state: { _tag: 'Removing', name } } : {},
      },
    },
    Removing: {
      workers: { remove: { run: () => Effect.never } },
      on: {
        Removed: ({ name }, { model }) => ({
          state: { _tag: 'Idle' },
          model: { computers: model.computers.filter((one) => one !== name) },
          command: notify({ name }),
        }),
      },
    },
  },
});

export const mounted = {
  input: { email: 'ada@kestack.dev' },
  props: { verified: true },
};

const door = (careful: boolean) =>
  Actor.define('Door', {
    model: { open: Schema.Boolean, locked: Schema.Boolean },
    message: { Opened: {}, Closed: {}, Locked: {}, Unlocked: {} },
  }).build({
    init: () => ({ model: { open: false, locked: false } }),
    on: {
      Opened: (_, { model }) => (model.locked ? {} : { model: { open: true } }),
      Closed: () => ({ model: { open: false } }),
      Locked: (_, { model }) =>
        careful && model.open ? {} : { model: { locked: true } },
      Unlocked: () => ({ model: { locked: false } }),
    },
  });

export const Door = door(true);

export const CarelessDoor = door(false);

export const shut = ({
  model,
}: {
  readonly model: { readonly open: boolean; readonly locked: boolean };
}) => !(model.open && model.locked);

const counter = (cap: boolean) =>
  Actor.define('Counter', {
    model: { count: Schema.Number },
    message: { Bumped: { by: Schema.Literals([1, 2]) }, Reset: {} },
  }).build({
    init: () => ({ model: { count: 0 } }),
    on: {
      Bumped: ({ by }, { model }) =>
        cap && model.count + by > 3
          ? {}
          : { model: { count: model.count + by } },
      Reset: () => ({ model: { count: 0 } }),
    },
  });

export const Counter = counter(true);

export const LooseCounter = counter(false);

export const Search = Actor.define('Search', {
  model: { text: Schema.String },
  message: { Typed: { text: Schema.String } },
}).build({
  init: () => ({ model: { text: '' } }),
  on: { Typed: ({ text }) => ({ model: { text } }) },
});

export const Uploads = Actor.define('Uploads', {
  model: {
    uploading: Schema.Array(Schema.String),
    done: Schema.Array(Schema.String),
  },
  message: { Done: { id: Schema.String } },
}).build({
  init: () => ({ model: { uploading: ['1', '2'], done: [] } }),
  workers: {
    upload: { each: ({ model }) => model.uploading, run: () => Effect.never },
  },
  on: {
    Done: ({ id }, { model }) => ({
      model: {
        uploading: model.uploading.filter((one) => one !== id),
        done: [...model.done, id],
      },
    }),
  },
});
