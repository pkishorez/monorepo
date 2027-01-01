import { Effect, Stream } from 'effect';
import { FlowRefused } from '../../../../server/rpc/session/contract/index.ts';
import type { KabukiSessionCalls } from '../../contract/index.ts';

export type FlowCalls = Pick<
  KabukiSessionCalls,
  'flows' | 'playFlow' | 'setFlowSpeed' | 'flowSound' | 'setFlowSound'
>;

export const withoutFlows = (reason: string): FlowCalls => ({
  flows: () => Effect.succeed({ flows: [], openings: [], steps: [] }),
  playFlow: () => Stream.fail(new FlowRefused({ reason })),
  setFlowSpeed: () => Effect.void,
  flowSound: () => Effect.succeed(false),
  setFlowSound: () => Effect.void,
});
