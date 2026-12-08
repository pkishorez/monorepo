import { Context } from 'effect';
import type { Stream } from 'effect';

export class Computers extends Context.Service<
  Computers,
  {
    readonly of: (account: string) => Stream.Stream<Listing>;
  }
>()('Device/service/Computers') {}

export interface Computer {
  readonly id: string;
  readonly name: string;
  readonly online: boolean;
}

export type Listing =
  | { readonly _tag: 'Listed'; readonly computers: ReadonlyArray<Computer> }
  | { readonly _tag: 'Unreachable'; readonly reason: string };
