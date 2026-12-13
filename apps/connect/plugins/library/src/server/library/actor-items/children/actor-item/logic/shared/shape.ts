import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ItemNotFound } from '../../../../../../../actions.ts';
import { Choice, Want } from '../../../../../../../tables.ts';
import { Shelf } from '../../../../../services/shelf/contract/index.ts';
import {
  Change,
  EditChange,
  Needs,
  Row,
  Turn,
  Write,
} from '../../../../logic/shared/index.ts';

const Asked = Schema.TaggedUnion({
  Retry: {},
  Want: { want: Want },
  Trim: { choice: Choice },
  Cancel: {},
});

export const ItemShape = Actor.define('Item', {
  description:
    'One saved video or page: the one writer of its row and its files, which downloads, reads or trims only while it holds the turn',
  requires: [Shelf],
  input: { row: Row, write: Write },
  props: {
    download: Schema.NullOr(Turn),
    read: Schema.Boolean,
    trim: Schema.Boolean,
  },
  model: { row: Row, write: Write, asked: Schema.Array(Schema.String) },
  state: {
    Queued: {},
    Downloading: { progress: Schema.Finite },
    Ready: {},
    Trimming: Schema.Struct({ trim: Schema.String }).annotate({
      description:
        'Its trim runs, known by trim; a report from any other trim is old and dropped.',
    }),
    Failed: { why: Schema.String },
    Arranging: { ticket: Schema.String },
    Removing: {},
    Gone: {},
  },
  message: {
    Placed: Schema.Struct({
      next: Schema.Boolean,
      folder: Schema.NullOr(Schema.String),
      placedAt: Schema.Finite,
    }).annotate({ description: 'Put it in Up next or a folder of the Vault.' }),
    Filed: { folder: Schema.NullOr(Schema.String) },
    Watched: Schema.Struct({ watched: Schema.Finite }).annotate({
      description: 'Keep how much of it was watched, from 0 to 1.',
    }),
    ArrangeAsked: { ticket: Schema.String },
    Arranged: { ticket: Schema.String, row: Row },
    ArrangeDropped: { ticket: Schema.String },
    RemoveAsked: Schema.Struct({}).annotate({
      description: 'Remove it for good, with every file it keeps.',
    }),
    Forgotten: {},
    DownloadStarted: {},
    Described: { change: Change },
    Progressed: { progress: Schema.Finite },
    Downloaded: {
      file: Schema.String,
      size: Schema.Finite,
      readyAt: Schema.Finite,
    },
    DownloadFailed: { why: Schema.String },
    Known: { change: Change },
    ReadEnded: { change: Change },
    TrimStarted: { trim: Schema.String },
    TrimStepped: { trim: Schema.String, change: EditChange },
    TrimEnded: { trim: Schema.String, change: Change },
  },
  emits: { Needed: { needs: Needs }, Removed: {} },
  operations: {
    place: {
      args: {
        next: Schema.optionalKey(Schema.Boolean),
        folder: Schema.optionalKey(Schema.NullOr(Schema.String)),
      },
      result: Row,
      error: ItemNotFound,
    },
    file: {
      args: { folder: Schema.NullOr(Schema.String) },
      result: Row,
      error: ItemNotFound,
    },
    watch: {
      args: { watched: Schema.Finite },
      result: Row,
      error: ItemNotFound,
    },
    arrange: { args: { asked: Asked }, result: Row, error: ItemNotFound },
    remove: { args: {}, result: Schema.Void, error: ItemNotFound },
  },
});
