import { Context } from 'effect';
import type { Effect, Scope } from 'effect';
import type { AgentService } from '@kestack/ai-toolkit/agent';
import type {
  AgentKind,
  AgentStatus,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';

export class CodingAgents extends Context.Service<
  CodingAgents,
  {
    readonly userHome: string;
    readonly homes: Readonly<Record<AgentKind, string>>;
    readonly locate: (folder: string) => Effect.Effect<AgentHome | null>;
    readonly status: (home: AgentHome) => Effect.Effect<AgentStatus>;
    readonly open: (
      home: AgentHome,
    ) => Effect.Effect<LiveAgent, never, Scope.Scope>;
  }
>()('Server/service/CodingAgents') {}

export interface AgentHome {
  readonly kind: AgentKind;
  readonly home: string;
}

export type LiveAgent = Pick<
  AgentService,
  'harness' | 'events' | 'start' | 'send' | 'respond' | 'cancel' | 'close'
>;
