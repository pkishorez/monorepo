import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { CatalogItem, Request } from '../../../../actions.ts';
import { Studio } from '../../../services/studio/contract/index.ts';

export const Write = Schema.Literals(['insert', 'update', 'none']);

const Seed = Schema.Struct({ row: CatalogItem, write: Write });

const Waiting = Schema.Struct({ id: Schema.String, at: Schema.Finite });

export const DirectorShape = Actor.define('Director', {
  description:
    'Recovers every series, prepares the video tools, then gives one Course at a time its turn, oldest first',
  requires: [Studio],
  model: {
    ids: Schema.Array(Schema.String),
    seeds: Schema.Record(Schema.String, Seed),
    waiting: Schema.Array(Waiting),
    turn: Schema.NullOr(Schema.String),
  },
  state: {
    Recovering: {},
    Preparing: {},
    Retrying: { why: Schema.String },
    Open: {},
    Broken: { why: Schema.String },
  },
  message: {
    Recovered: { rows: Schema.Array(CatalogItem) },
    Unrecovered: { why: Schema.String },
    Prepared: {},
    Unprepared: { why: Schema.String },
    Again: {},
    Created: Schema.Struct({ row: CatalogItem }).annotate({
      description:
        'Queue a new series; one whose id is already here stays as it is.',
    }),
    Needed: { id: Schema.String, at: Schema.Finite },
    Released: { id: Schema.String },
  },
  operations: {
    create: {
      args: { id: Schema.String, request: Request },
      result: CatalogItem,
      error: Schema.Never,
    },
  },
});
