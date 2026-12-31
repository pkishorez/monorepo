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
  FlowSpeedAsked,
  HistoryAsked,
  InstanceNotFound,
  ListedFlows,
  ListedScene,
  LookAsked,
  Looked,
  MessageRefused,
  MoveAsked,
  MoveProgress,
  MoveRefused,
  Picked,
  PlayAsked,
  PossibleMove,
  Previewing,
  RenameAsked,
  DialAsked,
  Report,
  SendAsked,
  Sent,
  StepAsked,
  StepNotFound,
  Stepped,
  SceneRefused,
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
  readonly moves: () => Stream.Stream<ReadonlyArray<PossibleMove>, Unreachable>;
  readonly move: (
    asked: MoveAsked,
  ) => Stream.Stream<MoveProgress, MoveRefused | Unreachable>;
  readonly control: (
    asked: ControlAsked,
  ) => Effect.Effect<'done', ControlRefused | Unreachable>;
  readonly startOver: () => Effect.Effect<void, Unreachable>;
  readonly link: () => Stream.Stream<Link, Unreachable>;
  readonly scenes: () => Effect.Effect<ReadonlyArray<ListedScene>, Unreachable>;
  readonly play: (
    asked: PlayAsked,
  ) => Effect.Effect<Report, SceneRefused | Unreachable>;
  readonly flows: () => Effect.Effect<ListedFlows, Unreachable>;
  readonly playFlow: (
    asked: FlowAsked,
  ) => Stream.Stream<FlowNews, FlowRefused | Unreachable>;
  readonly setFlowSpeed: (
    asked: FlowSpeedAsked,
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
  FlowSpeedAsked,
  From,
  HistoryAsked,
  InstanceNotFound,
  ListedFlows,
  ListedScene,
  LookAsked,
  Looked,
  MessageRefused,
  MoveAsked,
  MoveProgress,
  MoveRefused,
  Named,
  Node,
  Now,
  Outcome,
  Picked,
  PlayAsked,
  Played,
  PossibleMove,
  Previewing,
  Provided,
  RenameAsked,
  DialAsked,
  Report,
  Runs,
  SendAsked,
  Sent,
  Shape,
  Step,
  StepAsked,
  StepNotFound,
  Stepped,
  SceneRefused,
  Tagged,
  Takes,
  Told,
  Wanted,
  Within,
  Work,
  Worker,
  Working,
} from '../../../server/rpc/session/contract/index.ts';
