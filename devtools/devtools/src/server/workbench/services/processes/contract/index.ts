import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class ProcessFailed extends Data.TaggedError('ProcessFailed')<{
  readonly message: string;
}> {}

export class Processes extends Context.Service<Processes, ProcessesCalls>()(
  'Workbench/server/Processes',
) {}

export interface ProcessesCalls {
  readonly command: (
    asked: CommandAsked,
  ) => Effect.Effect<number, ProcessFailed>;
  readonly staticSite: (
    asked: StaticSiteAsked,
  ) => Effect.Effect<never, ProcessFailed>;
}

export interface CommandAsked {
  readonly command: string;
  readonly folder: string;
  readonly env: Readonly<Record<string, string>>;
  readonly log: string;
}

export interface StaticSiteAsked {
  readonly files: string;
  readonly host: string | null;
  readonly port: number;
  readonly routes: Readonly<Record<string, string>>;
  readonly certificate: string | null;
}
