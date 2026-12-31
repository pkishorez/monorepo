import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type { RpcClientError } from 'effect/rpc';
import type {
  Action,
  AtAsked,
  Branch,
  Link,
  ControlAsked,
  ControlRefused,
  EvaluateAsked,
  Evaluated,
  FakeNow,
  FlowAsked,
  FlowNews,
  FlowRefused,
  FlowSoundAsked,
  FlowSpeedAsked,
  HistoryAsked,
  InstanceNotFound,
  ListedFlows,
  LookAsked,
  Looked,
  MessageRefused,
  Picked,
  Previewing,
  RenameAsked,
  DialAsked,
  SendAsked,
  Sent,
  StepAsked,
  StepNotFound,
  Stepped,
  Told,
} from '../../../server/rpc/session/contract/index.ts';

export class KabukiSession extends Context.Service<
  KabukiSession,
  KabukiSessionCalls
>()('Devtools/service/KabukiSession') {}

export type Unreachable = RpcClientError.RpcClientError;
export interface KabukiSessionCalls {
  readonly history: (asked: HistoryAsked) => Stream.Stream<Told, Unreachable>;
  readonly step: (
    asked: StepAsked,
  ) => Effect.Effect<Stepped, StepNotFound | Unreachable>;
  readonly look: (
    asked: LookAsked,
  ) => Effect.Effect<Looked, StepNotFound | InstanceNotFound | Unreachable>;
  readonly outline: () => Stream.Stream<Branch, Unreachable>;
  readonly actions: (
    asked: AtAsked,
  ) => Stream.Stream<ReadonlyArray<Action>, Unreachable>;
  readonly mark: (asked: AtAsked) => Stream.Stream<void, Unreachable>;
  readonly send: (
    asked: SendAsked,
  ) => Effect.Effect<
    Sent,
    InstanceNotFound | MessageRefused | Previewing | Unreachable
  >;
  readonly world: () => Stream.Stream<ReadonlyArray<FakeNow>, Unreachable>;
  readonly control: (
    asked: ControlAsked,
  ) => Effect.Effect<'done', ControlRefused | Unreachable>;
  readonly startOver: () => Effect.Effect<void, Unreachable>;
  readonly link: () => Stream.Stream<Link, Unreachable>;
  readonly flows: () => Effect.Effect<ListedFlows, Unreachable>;
  readonly playFlow: (
    asked: FlowAsked,
  ) => Stream.Stream<FlowNews, FlowRefused | Unreachable>;
  readonly setFlowSpeed: (
    asked: FlowSpeedAsked,
  ) => Effect.Effect<void, Unreachable>;
  readonly flowSound: () => Effect.Effect<boolean, Unreachable>;
  readonly setFlowSound: (
    asked: FlowSoundAsked,
  ) => Effect.Effect<void, Unreachable>;
  readonly evaluate: (
    asked: EvaluateAsked,
  ) => Effect.Effect<Evaluated, Unreachable>;
  readonly takeOver: () => Effect.Effect<void, Unreachable>;
  readonly rename: (asked: RenameAsked) => Effect.Effect<void, Unreachable>;
  readonly retry: () => Effect.Effect<void, Unreachable>;
  readonly dialAt: (asked: DialAsked) => Effect.Effect<void, Unreachable>;
  readonly pick: () => Effect.Effect<Picked, Unreachable>;
}

export type LinkCalls = Pick<
  KabukiSessionCalls,
  'link' | 'takeOver' | 'rename' | 'retry' | 'dialAt'
>;

export type {
  Action,
  AtAsked,
  Branch,
  Link,
  Asked,
  BeforeAfter,
  Change,
  ControlAsked,
  ControlRefused,
  Cursor,
  Entry,
  EvaluateAsked,
  Evaluated,
  Failed,
  FakeNow,
  Field,
  FlowAsked,
  FlowAt,
  FlowNews,
  FlowRefused,
  FlowReport,
  FlowSpeed,
  FlowSoundAsked,
  FlowSpeedAsked,
  From,
  HistoryAsked,
  InstanceNotFound,
  ListedFlows,
  LookAsked,
  Looked,
  MessageRefused,
  Named,
  Node,
  Now,
  Outcome,
  Picked,
  Played,
  Previewing,
  Provided,
  RenameAsked,
  DialAsked,
  Runs,
  SendAsked,
  Sent,
  Shape,
  Step,
  StepAsked,
  StepNotFound,
  Stepped,
  Tagged,
  Takes,
  Told,
  Wanted,
  Within,
  Work,
  Worker,
  Working,
} from '../../../server/rpc/session/contract/index.ts';
