import { Schema, Struct } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Item } from '../../../../actions.ts';
import { Edit } from '../../../../tables.ts';
import { Shelf } from '../../../services/shelf/contract/index.ts';

const {
  fileUrl: _fileUrl,
  trimmedUrl: _trimmedUrl,
  pictureUrl: _pictureUrl,
  ...rowFields
} = Item.fields;

export const Row = Schema.Struct(rowFields);

export const Change = Row.mapFields(Struct.omit(['id'])).mapFields(
  Struct.map(Schema.optionalKey),
);

export const EditChange = Edit.mapFields(Struct.map(Schema.optionalKey));

export const Write = Schema.Literals(['insert', 'update', 'none']);

export const Needs = Schema.Struct({
  download: Schema.NullOr(Schema.Finite),
  read: Schema.NullOr(Schema.Finite),
  trim: Schema.NullOr(Schema.Finite),
});

export const Turn = Schema.Struct({ place: Schema.Number, of: Schema.Number });

const Seed = Schema.Struct({ row: Row, write: Write });

const Lane = Schema.Struct({
  waiting: Schema.Array(
    Schema.Struct({ id: Schema.String, at: Schema.Finite }),
  ),
  running: Schema.Array(Schema.String),
});

export const ItemsShape = Actor.define('Items', {
  description:
    'Every saved video and page: recovers their rows, checks the download tools, and gives turns to download, read and trim, oldest first',
  requires: [Shelf],
  model: {
    ids: Schema.Array(Schema.String),
    seeds: Schema.Record(Schema.String, Seed),
    links: Schema.Record(Schema.String, Schema.String),
    needs: Schema.Record(Schema.String, Needs),
    downloads: Lane,
    reads: Lane,
    trims: Lane,
    finished: Schema.Number,
  },
  state: {
    Recovering: {},
    Checking: {},
    Missing: { tools: Schema.Array(Schema.String) },
    Unchecked: Schema.Struct({ why: Schema.String }).annotate({
      description:
        'The download tools could not be checked; it says why and checks again later.',
    }),
    Open: {},
    Broken: { why: Schema.String },
  },
  message: {
    Recovered: { rows: Schema.Array(Row) },
    Unrecovered: { why: Schema.String },
    Checked: { missing: Schema.Array(Schema.String) },
    Unchecked: { why: Schema.String },
    Again: {},
    Saved: Schema.Struct({ row: Row, link: Schema.String }).annotate({
      description:
        'Keep a new link; a link already kept, however it is written, stays as it is.',
    }),
    Needed: { id: Schema.String, needs: Needs },
    Removed: { id: Schema.String },
  },
  operations: {
    save: {
      args: { row: Row, link: Schema.String },
      result: Schema.String,
      error: Schema.Never,
    },
  },
});
