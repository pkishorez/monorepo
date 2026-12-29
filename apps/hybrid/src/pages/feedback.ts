import { Effect, Schema, Stream } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { Feel, Settings } from './shared/feel/index.ts';

const NOTES = ['Milk and eggs', 'Call the bank', 'Book the train'];

const choose = Command.make('choose', {
  args: Settings,
  run: (settings) => Effect.flatMap(Feel, (feel) => feel.choose(settings)),
});

export const FeedbackPage = Actor.define('Feedback', {
  requires: [Feel],
  model: {
    settings: Schema.NullOr(Settings),
    notes: Schema.Array(Schema.String),
  },
  message: {
    SettingsRead: { settings: Settings },
    Chosen: Schema.Struct({ settings: Settings }).annotate({
      title: 'Choose the feel',
      description: 'Set how a press moves, whether it taps, and the sounds.',
    }),
    NoteSwiped: Schema.Struct({ note: Schema.String }).annotate({
      title: 'Swipe a note away',
      description: 'Take one of the sample notes out of the list.',
    }),
    NotesRestored: Schema.Struct({}).annotate({
      title: 'Put the notes back',
      description: 'Bring back every sample note that was swiped away.',
    }),
  },
});

export const FeedbackLive = FeedbackPage.build({
  init: () => ({ model: { settings: null, notes: NOTES } }),
  workers: {
    settings: {
      run: (self) =>
        Effect.flatMap(Feel, (feel) =>
          Stream.runForEach(feel.settings, (settings) =>
            self.send({ _tag: 'SettingsRead', settings }),
          ),
        ),
    },
  },
  on: {
    SettingsRead: ({ settings }) => ({ model: { settings } }),
    Chosen: ({ settings }) => ({ command: choose(settings) }),
    NoteSwiped: ({ note }, { model }) => ({
      model: { notes: model.notes.filter((each) => each !== note) },
    }),
    NotesRestored: () => ({ model: { notes: NOTES } }),
  },
});
