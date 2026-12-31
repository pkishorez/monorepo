import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import {
  Action,
  AtAsked,
  Branch,
  HistoryAsked,
  InstanceNotFound,
  LookAsked,
  Looked,
  MessageRefused,
  Previewing,
  SendAsked,
  Sent,
  StepAsked,
  StepNotFound,
  Stepped,
  Told,
} from './app.ts';
import {
  ControlAsked,
  ControlRefused,
  FakeNow,
  ListedScene,
  MoveAsked,
  MoveProgress,
  MoveRefused,
  PlayAsked,
  PossibleMove,
  Report,
  SceneRefused,
} from './fakes.ts';
import {
  FlowAsked,
  FlowNews,
  FlowRefused,
  FlowSpeedAsked,
  ListedFlows,
} from './flows.ts';
import {
  DialAsked,
  EvaluateAsked,
  Evaluated,
  Link,
  Picked,
  RenameAsked,
} from './page.ts';

export const KabukiSessionRpcs = RpcGroup.make(
  Rpc.make('history', { payload: HistoryAsked, success: Told, stream: true }),
  Rpc.make('step', {
    payload: StepAsked,
    success: Stepped,
    error: StepNotFound,
  }),
  Rpc.make('look', {
    payload: LookAsked,
    success: Looked,
    error: Schema.Union([StepNotFound, InstanceNotFound]),
  }),
  Rpc.make('outline', { success: Branch, stream: true }),
  Rpc.make('actions', {
    payload: AtAsked,
    success: Schema.Array(Action),
    stream: true,
  }),
  Rpc.make('mark', { payload: AtAsked, success: Schema.Void, stream: true }),
  Rpc.make('send', {
    payload: SendAsked,
    success: Sent,
    error: Schema.Union([InstanceNotFound, MessageRefused, Previewing]),
  }),
  Rpc.make('world', { success: Schema.Array(FakeNow), stream: true }),
  Rpc.make('moves', { success: Schema.Array(PossibleMove), stream: true }),
  Rpc.make('move', {
    payload: MoveAsked,
    success: MoveProgress,
    error: MoveRefused,
    stream: true,
  }),
  Rpc.make('control', {
    payload: ControlAsked,
    success: Schema.Literal('done'),
    error: ControlRefused,
  }),
  Rpc.make('startOver'),
  Rpc.make('link', { success: Link, stream: true }),
  Rpc.make('scenes', { success: Schema.Array(ListedScene) }),
  Rpc.make('play', {
    payload: PlayAsked,
    success: Report,
    error: SceneRefused,
  }),
  Rpc.make('flows', { success: ListedFlows }),
  Rpc.make('playFlow', {
    payload: FlowAsked,
    success: FlowNews,
    error: FlowRefused,
    stream: true,
  }),
  Rpc.make('setFlowSpeed', { payload: FlowSpeedAsked }),
  Rpc.make('evaluate', { payload: EvaluateAsked, success: Evaluated }),
  Rpc.make('takeOver'),
  Rpc.make('rename', { payload: RenameAsked }),
  Rpc.make('retry'),
  Rpc.make('dialAt', { payload: DialAsked }),
  Rpc.make('pick', { success: Picked }),
);
