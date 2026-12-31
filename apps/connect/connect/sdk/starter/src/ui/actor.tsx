import { Effect, Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  AppServers,
  changeFailed,
  Computers,
  Screen,
  Updates,
} from '@kestack/connect-sdk/ui';
import { Replica } from '@kestack/replica-toolkit';
import { AddNote, DeleteNote, NoteList } from './replica.ts';
import { Body } from './view.tsx';

const OnComputer = { computerId: Schema.String };

export const AppShape = Actor.define('App', {
  description: 'The notes on every Computer shown, and a field to add one',
  requires: [
    Computers,
    AppServers,
    Screen,
    Updates,
    ...Replica.requires(NoteList, AddNote, DeleteNote),
  ],
  model: { text: Schema.String, problem: Schema.NullOr(Schema.String) },
  data: {
    computers: Computers.data,
    release: Updates.data,
    notes: Computers.eachData(NoteList),
  },
  state: { Listing: {}, TitleOpen: {} },
  message: {
    TitleOpened: {},
    TitleClosed: {},
    ComputerChosen: { computerId: Schema.NullOr(Schema.String) },
    CheckAsked: {},
    UpdateAsked: {},
    StopAsked: {},
    TextChanged: { text: Schema.String },
    AddAsked: OnComputer,
    DeleteAsked: { ...OnComputer, noteId: Schema.String },
    ChangeFailed: { why: Schema.String },
  },
});

export const App = AppShape.build({
  init: () => ({
    model: { text: '', problem: null },
    state: { _tag: 'Listing' },
  }),
  data: {
    computers: Computers.read(),
    release: Updates.read(),
    notes: Computers.readEach(NoteList),
  },
  on: {
    ComputerChosen: ({ computerId }) => ({
      command: Computers.choose({ computerId }),
    }),
    CheckAsked: () => ({ command: Updates.check({}) }),
    UpdateAsked: () => ({ command: Updates.start({}) }),
    StopAsked: () => ({ command: Updates.stop({}) }),
    TextChanged: ({ text }) => ({ model: { text } }),
    AddAsked: ({ computerId }, { model }) =>
      model.text.trim() === ''
        ? {}
        : {
            model: { text: '', problem: null },
            command: AddNote.run(
              { computerId, noteId: crypto.randomUUID(), text: model.text },
              { failed: changeFailed },
            ),
          },
    DeleteAsked: ({ computerId, noteId }) => ({
      model: { problem: null },
      command: DeleteNote.run({ computerId, noteId }, { failed: changeFailed }),
    }),
    ChangeFailed: ({ why }) => ({ model: { problem: why } }),
  },
  states: {
    Listing: {
      on: { TitleOpened: () => ({ state: { _tag: 'TitleOpen' } }) },
    },
    TitleOpen: {
      on: { TitleClosed: () => ({ state: { _tag: 'Listing' } }) },
      workers: {
        drawer: {
          run: (self) =>
            Effect.flatMap(Screen, ({ untilBack }) => untilBack).pipe(
              Effect.andThen(self.send({ _tag: 'TitleClosed' })),
            ),
        },
      },
    },
  },
});

export const AppView = View.make(App, (self) => <Body {...self} />);
