import { Context, Data } from 'effect';
import type { Effect, Scope } from 'effect';

export class AddressRefused extends Data.TaggedError('AddressRefused')<{
  readonly message: string;
}> {}

export class Addresses extends Context.Service<Addresses, AddressesCalls>()(
  'Workbench/server/Addresses',
) {}

export interface AddressesCalls {
  readonly open: (
    asked: Address,
  ) => Effect.Effect<void, AddressRefused, Scope.Scope>;
  readonly waitUntilOpen: (port: number) => Effect.Effect<void>;
  readonly certificate: Effect.Effect<string | null>;
}

export interface Address {
  readonly host: string;
  readonly port: number;
}
