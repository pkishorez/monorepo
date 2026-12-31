import type { Tagged } from '../core/index.ts';
import { Act } from './act.ts';
import type { ClickStep, ControlStep, TypeStep } from './act.ts';

export type { ClickStep, ControlStep, TypeStep };

export interface SendStep {
  readonly _tag: 'Send';
  readonly slot?: string;
  readonly key?: string;
  readonly message: Tagged;
}

export interface PropsStep {
  readonly _tag: 'Props';
  readonly props: unknown;
}

export interface GapStep {
  readonly _tag: 'Gap';
  readonly seconds: number;
}

export type MoveStep = ControlStep | ClickStep | TypeStep | GapStep;

export type Step = SendStep | PropsStep | MoveStep;

const control = (
  fake: string,
  control: string,
  payload: unknown,
): ControlStep => ({ _tag: 'Control', fake, control, payload });

const gap = (seconds: number): GapStep => ({ _tag: 'Gap', seconds });

export const Step = {
  control,
  on: Act.on,
  click: Act.click,
  type: Act.type,
  gap,
};
