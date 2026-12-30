import { Context, Data } from 'effect';
import type { Effect, Scope } from 'effect';
import type { AgentService } from '@kestack/ai-toolkit/agent';
import type {
  AgentKind,
  AgentStatus,
  AgentUsage,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';

export class CodingAgents extends Context.Service<
  CodingAgents,
  {
    readonly userHome: string;
    readonly homes: Readonly<Record<AgentKind, string>>;
    readonly locate: (folder: string) => Effect.Effect<AgentHome | null>;
    readonly makeHome: (
      kind: AgentKind,
    ) => Effect.Effect<AgentHome, HomeNotMade>;
    readonly status: (home: AgentHome) => Effect.Effect<AgentStatus>;
    readonly usage: (home: AgentHome) => Effect.Effect<AgentUsage | null>;
    readonly signIn: (
      home: AgentHome,
    ) => Effect.Effect<SigningIn, NotSignedIn, Scope.Scope>;
    readonly open: (
      home: AgentHome,
    ) => Effect.Effect<LiveAgent, never, Scope.Scope>;
  }
>()('Server/service/CodingAgents') {}

export class HomeNotMade extends Data.TaggedError('HomeNotMade')<{
  readonly why: string;
}> {}

export class NotSignedIn extends Data.TaggedError('NotSignedIn')<{
  readonly why: string;
}> {}

export interface AgentHome {
  readonly kind: AgentKind;
  readonly home: string;
}

export interface SigningIn {
  readonly link: string;
  readonly code: string | null;
  readonly wantsCode: boolean;
  readonly giveCode: (code: string) => Effect.Effect<void>;
  readonly ended: Effect.Effect<void, NotSignedIn>;
}

export type LiveAgent = Pick<
  AgentService,
  'harness' | 'events' | 'start' | 'send' | 'respond' | 'cancel' | 'close'
>;
