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
  FakeNow,
  HistoryAsked,
  InstanceNotFound,
  ListedStory,
  LookAsked,
  Looked,
  MessageRefused,
  PlayAsked,
  Previewing,
  Report,
  SendAsked,
  Sent,
  StepAsked,
  StepNotFound,
  Stepped,
  StoryRefused,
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
  readonly stories: () => Effect.Effect<
    ReadonlyArray<ListedStory>,
    Unreachable
  >;
  readonly play: (
    asked: PlayAsked,
  ) => Effect.Effect<Report, StoryRefused | Unreachable>;
}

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
  Failed,
  FakeNow,
  Field,
  From,
  HistoryAsked,
  InstanceNotFound,
  ListedStory,
  LookAsked,
  Looked,
  MessageRefused,
  Named,
  Node,
  Now,
  Outcome,
  PlayAsked,
  Played,
  Previewing,
  Provided,
  Report,
  Runs,
  SendAsked,
  Sent,
  Shape,
  Step,
  StepAsked,
  StepNotFound,
  Stepped,
  StoryRefused,
  Tagged,
  Takes,
  Told,
  Wanted,
  Within,
  Work,
  Worker,
  Working,
} from '../../../server/rpc/session/contract/index.ts';
