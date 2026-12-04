import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { ConnectUiHost, InstanceApi } from '@kestack/connect-plugin/ui';
import { Note } from '@kestack/connect-plugin-notes/api';

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const NoteListShape = Actor.define('NoteList', {
  description:
    'Every note on this Computer, pinned first then newest: searched by its words, opened, or a new one made and opened.',
  requires: [InstanceApi, ConnectUiHost, Navigation],
  props: Schema.Struct({ notes: Schema.Array(Note), now: Schema.Finite }),
  model: { query: Schema.String, creating: Schema.Boolean },
  data: { now: { schema: Schema.Finite, initial: 0 } },
  message: {
    Searched: asked(
      { query: Schema.String },
      'Show only the notes whose title or body has every word typed, in any case',
    ),
    Opened: asked({ id: Schema.String }, 'Open one note to read and edit it'),
    CreateAsked: asked({}, 'Make a new, empty note and open it'),
    CreateEnded: { id: Schema.NullOr(Schema.String) },
  },
});
