import { Effect, Layer, Schema, Stream } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { Api } from './api/index.ts';
import { PagesGroup } from './reads.ts';
import { Reloads, Toasts } from './toasts.ts';

const Toast = Schema.Struct({ id: Schema.Number, text: Schema.String });

export const SWITCH_DELAY = 150;
export const SWITCH_MINIMUM = 300;

const switchTo = Command.make('switchTo', {
  args: Schema.Struct({ userId: Schema.String }),
  run: ({ userId }) =>
    Effect.gen(function* () {
      yield* (yield* Api).switchTo(userId);
      return { _tag: 'SwitchConfirmed' as const };
    }).pipe(failedAs),
});

const signOut = Command.make('signOut', {
  args: Schema.Struct({ userId: Schema.String, email: Schema.String }),
  run: ({ userId, email }) =>
    Effect.gen(function* () {
      yield* (yield* Api).signOut(userId);
      yield* forget;
      return { _tag: 'SignedOutOne' as const, email };
    }).pipe(failedAs),
});

const signOutAll = Command.make('signOutAll', {
  args: Schema.Struct({}),
  run: () =>
    Effect.gen(function* () {
      yield* (yield* Api).signOutAll;
      yield* forget;
      return { _tag: 'SignedOutAll' as const };
    }).pipe(failedAs),
});

const forget = Effect.ignore(PagesGroup.effect.clear());

function failedAs<A, R>(effect: Effect.Effect<A, { message: string }, R>) {
  return effect.pipe(
    Effect.catch((error) =>
      Effect.succeed({ _tag: 'Failed' as const, message: error.message }),
    ),
  );
}

const toastMillis = (text: string) =>
  Math.min(7000, 2500 + text.split(/\s+/).length * 250);

const AppModel = Schema.Struct({
  busy: Schema.NullOr(Schema.String),
  reload: Schema.Number,
  known: Schema.NullOr(Schema.String),
  switching: Schema.NullOr(
    Schema.Struct({
      userId: Schema.String,
      email: Schema.String,
      since: Schema.Number,
      shownAt: Schema.NullOr(Schema.Number),
      step: Schema.Literals(['chosen', 'confirmed', 'landed']),
    }),
  ),
  toasts: Schema.Array(Toast),
  nextToast: Schema.Number,
});

export const App = Actor.define('App', {
  requires: [Api, ...Replica.requires(PagesGroup)],
  model: AppModel,
  message: Schema.TaggedUnion({
    PageLanded: { epoch: Schema.Number },
    AccountsSeen: { accounts: Schema.String },
    SwitchChosen: { userId: Schema.String, email: Schema.String },
    SwitchShown: {},
    SwitchConfirmed: {},
    SwitchDone: {},
    SignOutChosen: { userId: Schema.String, email: Schema.String },
    SignedOutOne: { email: Schema.String },
    SignOutAllChosen: {},
    SignedOutAll: {},
    Failed: { message: Schema.String },
    Toasted: { text: Schema.String },
    ToastExpired: { id: Schema.Number },
  }),
});

type Model = typeof AppModel.Type;

const toasted = (model: Model, text: string): Model => ({
  ...model,
  toasts: [...model.toasts, { id: model.nextToast, text }].slice(-3),
  nextToast: model.nextToast + 1,
});

const anew = (model: Model): Model => ({ ...model, reload: model.reload + 1 });

const switched = (model: Model): Model =>
  model.switching
    ? toasted(
        { ...model, busy: null, switching: null },
        `Switched to ${model.switching.email}`,
      )
    : model;

export const AppLive = App.build({
  init: () => ({
    model: {
      busy: null,
      reload: 0,
      known: null,
      switching: null,
      toasts: [],
      nextToast: 0,
    },
  }),
  provides: {
    capabilities: [Toasts, Reloads],
    layer: (self) =>
      Layer.mergeAll(
        Layer.succeed(Toasts, {
          show: (text) => self.send({ _tag: 'Toasted', text }),
        }),
        Layer.succeed(Reloads, {
          asked: Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
            Stream.map(({ model }) => model.reload),
            Stream.changes,
          ),
          landed: (epoch) => self.send({ _tag: 'PageLanded', epoch }),
          seen: (accounts) => self.send({ _tag: 'AccountsSeen', accounts }),
        }),
      ),
  },
  workers: {
    showSwitch: {
      while: ({ model }) =>
        model.switching !== null &&
        model.switching.shownAt === null &&
        model.switching.step !== 'landed',
      run: (self) =>
        Effect.gen(function* () {
          const { model } = yield* self.get;
          const since = model.switching?.since ?? 0;
          yield* Effect.sleep(
            Math.max(0, since + SWITCH_DELAY - (yield* self.now)),
          );
          yield* self.send({ _tag: 'SwitchShown' });
        }),
    },
    endSwitch: {
      while: ({ model }) => model.switching?.step === 'landed',
      run: (self) =>
        Effect.gen(function* () {
          const { model } = yield* self.get;
          const shownAt = model.switching?.shownAt ?? 0;
          yield* Effect.sleep(
            Math.max(0, shownAt + SWITCH_MINIMUM - (yield* self.now)),
          );
          yield* self.send({ _tag: 'SwitchDone' });
        }),
    },
    toast: {
      each: ({ model }) => model.toasts.map((toast) => `${toast.id}`),
      run: (self, key) =>
        Effect.gen(function* () {
          const { model } = yield* self.get;
          const toast = model.toasts.find((each) => `${each.id}` === key);
          yield* Effect.sleep(toastMillis(toast?.text ?? ''));
          yield* self.send({ _tag: 'ToastExpired', id: Number(key) });
        }),
    },
  },
  on: {
    SwitchChosen: ({ userId, email }, { model, at }) =>
      model.busy !== null
        ? {}
        : {
            model: {
              ...model,
              busy: userId,
              switching: {
                userId,
                email,
                since: at,
                shownAt: null,
                step: 'chosen',
              },
            },
            command: switchTo({ userId }),
          },
    SwitchShown: (_, { model, at }) =>
      model.switching
        ? {
            model: { ...model, switching: { ...model.switching, shownAt: at } },
          }
        : {},
    SwitchConfirmed: (_, { model }) =>
      model.switching
        ? {
            model: {
              ...anew(model),
              switching: { ...model.switching, step: 'confirmed' },
            },
          }
        : {},
    PageLanded: ({ epoch }, { model, at }) => {
      const shownAt = model.switching?.shownAt ?? null;
      if (model.switching?.step !== 'confirmed' || epoch !== model.reload)
        return {};
      return shownAt !== null && at < shownAt + SWITCH_MINIMUM
        ? {
            model: {
              ...model,
              switching: { ...model.switching, step: 'landed' },
            },
          }
        : { model: switched(model) };
    },
    SwitchDone: (_, { model }) => ({ model: switched(model) }),
    SignOutChosen: ({ userId, email }, { model }) =>
      model.busy !== null
        ? {}
        : {
            model: { ...model, busy: userId },
            command: signOut({ userId, email }),
          },
    AccountsSeen: ({ accounts }, { model }) => ({
      model: { ...model, known: accounts },
    }),
    SignedOutOne: ({ email }, { model }) => ({
      model: toasted({ ...model, busy: null }, `Signed out of ${email}`),
    }),
    SignOutAllChosen: (_, { model }) =>
      model.busy !== null
        ? {}
        : { model: { ...model, busy: 'all' }, command: signOutAll({}) },
    SignedOutAll: (_, { model }) => ({
      model: toasted(
        { ...model, busy: null },
        'Signed out of every account on this browser',
      ),
    }),
    Failed: ({ message }, { model }) => ({
      model: toasted({ ...model, busy: null, switching: null }, message),
    }),
    Toasted: ({ text }, { model }) => ({ model: toasted(model, text) }),
    ToastExpired: ({ id }, { model }) => ({
      model: {
        ...model,
        toasts: model.toasts.filter((toast) => toast.id !== id),
      },
    }),
  },
});
