import { Router } from '@kestack/kabuki/routing';
import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { listRoute } from '../../../logic/shared/index.ts';
import { copy, remove, save } from './commands.ts';
import { draftOf, type NoteEditorShape } from './shared/index.ts';

type Data = InstanceOf<typeof NoteEditorShape>;
type Model = Data['model'];

const AWAY = 'Not saved: the Computer is away';

export const init: InitOf<typeof NoteEditorShape> = ({ id, note }) => ({
  model: {
    id,
    title: note?.title ?? '',
    body: note?.body ?? '',
    base: note?.version ?? 0,
    dirty: false,
    edits: 0,
    sending: null,
    again: false,
    saving: { _tag: 'Saved' },
  },
});

const sent = (model: Model, data: Data) => {
  if (!model.dirty || data.props.note === null) return { model };
  if (model.sending !== null) return { model: { ...model, again: true } };
  return {
    model: {
      ...model,
      sending: model.edits,
      saving: { _tag: 'Saving' as const },
    },
    command: save({
      id: model.id,
      title: model.title,
      body: model.body,
      version: model.base,
      edits: model.edits,
    }),
  };
};

const ended = (model: Model, data: Data) =>
  model.again ? sent({ ...model, again: false }, data) : { model };

const edited = (data: Data, change: Partial<Model>) => ({
  model: {
    ...draftOf(data),
    ...change,
    dirty: true,
    edits: data.model.edits + 1,
  },
  emit: data.model.dirty ? [] : [{ _tag: 'Edited' as const }],
});

export const updates: UpdatesOf<typeof NoteEditorShape> = {
  TitleTyped: ({ title }, data) => edited(data, { title }),
  BodyTyped: ({ body }, data) => edited(data, { body }),
  TheirsUsed: (_, { model }) =>
    model.saving._tag === 'Changed'
      ? {
          model: {
            dirty: false,
            base: model.saving.theirs.version,
            title: model.saving.theirs.title,
            body: model.saving.theirs.body,
            saving: { _tag: 'Saved' },
          },
        }
      : {},
  MineKept: (_, data) =>
    data.model.saving._tag === 'Changed'
      ? edited(data, {
          base: data.model.saving.theirs.version,
          saving: { _tag: 'Saving' },
        })
      : {},
  TypingPaused: (_, data) => sent(data.model, data),
  NoteLeft: (_, data) => sent(data.model, data),
  SaveEnded: ({ edits, outcome }, data) => {
    const model = { ...data.model, sending: null };
    switch (outcome._tag) {
      case 'Saved':
        return ended(
          {
            ...model,
            base: outcome.version,
            ...(model.edits === edits
              ? { dirty: false, saving: { _tag: 'Saved' as const } }
              : {}),
          },
          data,
        );
      case 'Changed':
        return {
          model: {
            ...model,
            again: false,
            saving: { _tag: 'Changed' as const, theirs: outcome.note },
          },
        };
      case 'Failed':
        return ended(
          { ...model, saving: { _tag: 'Failed' as const, why: AWAY } },
          data,
        );
    }
  },
  PinAsked: (_, { props }) =>
    props.note === null
      ? {}
      : { emit: { _tag: 'PinChanged', pinned: !props.note.pinned } },
  CopyAsked: (_, data) => ({ command: copy({ text: draftOf(data).body }) }),
  DeleteAsked: (_, data) => ({
    command: remove({ id: data.model.id, title: draftOf(data).title }),
  }),
  Deleted: () => ({ command: Router.push(listRoute) }),
  BackAsked: () => ({ command: Router.push(listRoute) }),
  Settled: () => ({ emit: { _tag: 'Settled' } }),
};
