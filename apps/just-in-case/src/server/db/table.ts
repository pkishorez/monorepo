import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { Letter } from '../rpc/contract/index.ts';

export const Author = EntityESchema.make('Author', 'account', {
  name: Schema.String,
  handle: Schema.String,
}).build();

export const Listing = EntityESchema.make('Listing', 'account', {
  handle: Schema.String,
  email: Schema.String,
}).build();

export const Status = Schema.Literals(['pending', 'accepted', 'declined']);
export type Status = typeof Status.Type;

export const Connection = EntityESchema.make('Connection', 'from', {
  email: Schema.String,
  name: Schema.String,
  status: Status,
  invitedAt: Schema.Finite,
  answeredAt: Schema.NullOr(Schema.Finite),
  letters: Schema.Boolean,
  location: Schema.Boolean,
}).build();
export type Connection = typeof Connection.Type;

export const Whereabouts = EntityESchema.make('Whereabouts', 'account', {
  lat: Schema.Finite,
  lng: Schema.Finite,
  accuracy: Schema.Finite,
  at: Schema.Finite,
}).build();

const table = StdTable.define('vault')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();

const letters = table
  .entity(Letter)
  .primary({ pk: ['account'] })
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .index('GSI1', 'byLink', { pk: ['link'], sk: ['id'] })
  .build();

const authors = table
  .entity(Author)
  .primary({ pk: ['account'] })
  .index('GSI1', 'byHandle', { pk: ['handle'], sk: ['account'] })
  .build();

const listings = table
  .entity(Listing)
  .primary({ pk: ['account'] })
  .index('GSI1', 'byHandle', { pk: ['handle'], sk: ['account'] })
  .build();

const connections = table
  .entity(Connection)
  .primary({ pk: ['email'] })
  .index('GSI1', 'byFrom', { pk: ['from'], sk: ['email'] })
  .build();

const whereabouts = table
  .entity(Whereabouts)
  .primary({ pk: ['account'] })
  .build();

export const vaultTable = StdTable.make(table, {
  letters,
  authors,
  listings,
  connections,
  whereabouts,
});
