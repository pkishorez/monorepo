import { Context } from 'effect';
import type { Stream } from 'effect';

export class Computers extends Context.Service<
  Computers,
  {
    readonly of: (account: string) => Stream.Stream<ReadonlyArray<Computer>>;
  }
>()('Device/service/Computers') {}

export interface Computer {
  readonly id: string;
  readonly name: string;
  readonly online: boolean;
}
