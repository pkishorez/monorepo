import { Context } from 'effect';
import type { Effect } from 'effect';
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
  }
>()('Server/service/CodingAgents') {}

export interface AgentHome {
  readonly kind: AgentKind;
  readonly home: string;
}
