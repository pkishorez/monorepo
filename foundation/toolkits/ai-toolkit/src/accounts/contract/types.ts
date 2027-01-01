import type { ModelInfo } from '../../agent/contract/index.ts';

/** One subscription or key, and the folder its harness keeps it in. */
export interface Account {
  readonly provider: string;
  readonly home: string;
}

export type AccountModel = ModelInfo;

/**
 * How an account is.
 *
 * `Missing` and `Outdated` are about Claude Code, which runs from this computer's own program.
 */
export type AccountStatus =
  | { readonly _tag: 'Missing' }
  | {
      readonly _tag: 'Outdated';
      readonly version: string;
      readonly canUpdate: boolean;
    }
  | { readonly _tag: 'SignedOut' }
  | {
      readonly _tag: 'Ready';
      readonly email: string | null;
      readonly plan: string | null;
      readonly models: ReadonlyArray<AccountModel>;
    };

export type {
  LimitWindow,
  PlanLimits,
} from '../../harness/opencode/contract/index.ts';
