import { Context, Data, type Effect } from 'effect';
import type { Risk } from '@kestack/connect-plugin-contract/shared';
import type { Called, Tool } from '../../door/contract/index.js';

export class TargetAway extends Data.TaggedError('TargetAway')<{
  readonly why: string;
}> {}

export class Target extends Context.Service<
  Target,
  {
    readonly tools: (
      at: TargetAt,
    ) => Effect.Effect<ReadonlyArray<TargetTool>, TargetAway>;
    readonly call: (
      at: TargetAt,
      tool: string,
      args: Readonly<Record<string, unknown>>,
    ) => Effect.Effect<Called, TargetAway>;
  }
>()('Cli/service/Target') {
  static readonly COMPUTER = 'computer';
}

export interface TargetAt {
  readonly plugin: string;
  readonly target: string;
  readonly credential: string | null;
  readonly local: { readonly port: number; readonly token: string } | null;
}

export interface TargetTool extends Tool {
  readonly risk: Risk;
  readonly query: boolean;
}

export type { Called, Tool };
