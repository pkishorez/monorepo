import type { InstanceOf } from '@kestack/kabuki/types';
import type { NoteEditorShape } from './shape.ts';

type Data = InstanceOf<typeof NoteEditorShape>;

export const draftOf = ({ model, props }: Data) =>
  !model.dirty && props.note !== null && props.note.version > model.base
    ? {
        title: props.note.title,
        body: props.note.body,
        base: props.note.version,
      }
    : { title: model.title, body: model.body, base: model.base };

export const statusOf = ({ model }: Data) => {
  switch (model.saving._tag) {
    case 'Saving':
      return 'Saving…';
    case 'Failed':
      return model.saving.why;
    case 'Changed':
      return 'Not saved';
    case 'Saved':
      return 'Saved';
  }
};

const halted = ({ model }: Data) =>
  model.saving._tag === 'Changed' || model.saving._tag === 'Failed';

const isBusy = (data: Data) =>
  data.props.note !== null &&
  (data.model.sending !== null || (data.model.dirty && !halted(data)));

export const isSettled = (data: Data) => !data.props.shown && !isBusy(data);

export const needsFlush = (data: Data) =>
  !data.props.shown &&
  data.props.note !== null &&
  data.model.dirty &&
  data.model.sending === null &&
  !halted(data);

export const waitKeys = ({ model, props }: Data) =>
  props.shown && props.note !== null && model.dirty
    ? [String(model.edits)]
    : [];
