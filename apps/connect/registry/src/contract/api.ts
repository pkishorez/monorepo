import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Listings } from './listing.js';

export class RegistryUnavailable extends Schema.TaggedError<RegistryUnavailable>()(
  'RegistryUnavailable',
  { message: Schema.String },
) {}

export const RegistryApi = RpcGroup.make(
  Rpc.make('List', {
    success: Listings,
    error: RegistryUnavailable,
    stream: true,
  }),
);
