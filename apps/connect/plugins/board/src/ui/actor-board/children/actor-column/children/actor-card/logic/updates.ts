import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { remove } from './commands.ts';
import type { CardShape } from './shared/index.ts';

export const init: InitOf<typeof CardShape> = ({ id }) => ({
  model: { id, editing: false, draft: '' },
});

export const updates: UpdatesOf<typeof CardShape> = {
  EditStarted: (_, { props }) => ({
    model: { editing: true, draft: props.title },
  }),
  Drafted: ({ title }) => ({ model: { draft: title } }),
  EditSaved: (_, { model, props }) => {
    if (!model.editing) return {};
    const wanted = model.draft.trim();
    return wanted === '' || wanted === props.title
      ? { model: { editing: false } }
      : {
          model: { editing: false },
          emit: { _tag: 'Renamed', title: wanted },
        };
  },
  EditCancelled: () => ({ model: { editing: false } }),
  MoveAsked: ({ column }) => ({ emit: { _tag: 'Moved', column } }),
  RemoveAsked: (_, { model, props }) => ({
    command: remove({ id: model.id, title: props.title }),
  }),
  DragStarted: () => ({ emit: { _tag: 'DragStarted' } }),
  DragEnded: () => ({ emit: { _tag: 'DragEnded' } }),
};
