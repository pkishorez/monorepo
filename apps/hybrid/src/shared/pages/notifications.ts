import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import {
  Notifications,
  Pending,
  type NotificationsSupport,
} from '@kestack/capability-notifications';
import { about } from './metadata/index.ts';
import { SupportShown } from './records/index.ts';

/*
 * Notifications: whether the person allowed them, a button to ask, then a
 * note to send now or, in the apps, in a few seconds, with the ones still
 * waiting listed so a person can close the app and see one arrive.
 */

export const DELAYS = [0, 10, 60] as const;
const Delay = Schema.Literals(DELAYS);

const shown = (support: NotificationsSupport): SupportShown => {
  switch (support._tag) {
    case 'Ready':
      return { level: 'ready', variant: support._tag, detail: 'Now or later' };
    case 'ShowOnly':
      return { level: 'limited', variant: support._tag, detail: support.via };
    case 'NeedsPermission':
      return {
        level: 'permission',
        variant: support._tag,
        detail: 'Not asked yet',
      };
    case 'Denied':
      return {
        level: 'unavailable',
        variant: support._tag,
        detail: 'Turned off in settings',
      };
    case 'Unavailable':
      return {
        level: 'unavailable',
        variant: support._tag,
        detail: support.reason,
      };
  }
};

const read = Effect.flatMap(
  Notifications,
  (notifications) => notifications.support,
);

const pendingOf = (support: NotificationsSupport) =>
  support._tag === 'Ready' ? support.pending : Effect.succeed([]);

const allow = Command.make('allow', {
  run: () =>
    Effect.gen(function* () {
      const support = yield* read;
      const after =
        support._tag === 'NeedsPermission' ? yield* support.request : support;
      return {
        _tag: 'Read' as const,
        support: shown(after),
        pending: yield* pendingOf(after),
      };
    }),
});

const send = Command.make('send', {
  args: Schema.Struct({ title: Schema.String, delay: Delay }),
  run: ({ title, delay }) =>
    Effect.gen(function* () {
      const support = yield* read;
      const note = {
        title,
        body: delay === 0 ? 'Sent just now.' : `Sent ${delay} seconds ago.`,
      };
      if (support._tag === 'Ready' && delay > 0)
        yield* support.schedule(note, new Date(Date.now() + delay * 1000));
      else if (support._tag === 'Ready' || support._tag === 'ShowOnly')
        yield* support.show(note);
      return { _tag: 'Sent' as const, pending: yield* pendingOf(support) };
    }).pipe(
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'Failed' as const, reason: error.message }),
      ),
    ),
});

const cancel = Command.make('cancel', {
  args: Schema.Struct({ id: Schema.Number }),
  run: ({ id }) =>
    Effect.gen(function* () {
      const support = yield* read;
      if (support._tag === 'Ready') yield* support.cancel(id);
      return { _tag: 'Sent' as const, pending: yield* pendingOf(support) };
    }),
});

export const NotificationsPage = Page.define({
  path: '/notifications',
  requires: [Notifications],
  metadata: about(
    '/notifications',
    'Notifications',
    'Notifications from the app: now wherever they exist, and later, even with the app closed, in the iOS and Android apps.',
  ),
  model: {
    support: Schema.NullOr(SupportShown),
    title: Schema.String,
    delay: Delay,
    sent: Schema.Number,
    pending: Schema.Array(Pending),
    failure: Schema.NullOr(Schema.String),
  },
  message: {
    Read: { support: SupportShown, pending: Schema.Array(Pending) },
    AllowPressed: Schema.Struct({}).annotate({
      description: 'Ask the person for permission to show notifications',
    }),
    TitleTyped: Schema.Struct({ title: Schema.String }).annotate({
      description: 'Type what the next notification says',
    }),
    DelayPicked: Schema.Struct({ delay: Delay }).annotate({
      description:
        'Pick how many seconds from now the next notification shows; 0 for at once',
    }),
    SendPressed: Schema.Struct({}).annotate({
      description: 'Send the notification typed, after the delay picked',
    }),
    CancelPressed: Schema.Struct({ id: Schema.Number }).annotate({
      description: 'Cancel a notification still waiting for its time',
    }),
    Sent: { pending: Schema.Array(Pending) },
    Failed: { reason: Schema.String },
  },
});

export const NotificationsLive = NotificationsPage.build({
  init: () => ({
    model: {
      support: null,
      title: 'Hello from Hybrid',
      delay: 0,
      sent: 0,
      pending: [],
      failure: null,
    },
  }),
  workers: {
    read: {
      run: (self) =>
        Effect.gen(function* () {
          const support = yield* read;
          yield* self.send({
            _tag: 'Read',
            support: shown(support),
            pending: yield* pendingOf(support),
          });
        }),
    },
  },
  on: {
    Read: ({ support, pending }) => ({ model: { support, pending } }),
    AllowPressed: () => ({ command: allow() }),
    TitleTyped: ({ title }) => ({ model: { title } }),
    DelayPicked: ({ delay }) => ({ model: { delay } }),
    SendPressed: (_, { model }) => ({
      model: { failure: null },
      command: send({ title: model.title, delay: model.delay }),
    }),
    CancelPressed: ({ id }) => ({ command: cancel({ id }) }),
    Sent: ({ pending }, { model }) => ({
      model: { pending, sent: model.sent + 1 },
    }),
    Failed: ({ reason }) => ({ model: { failure: reason } }),
  },
});
