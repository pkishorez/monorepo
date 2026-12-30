import type { Tagged } from '../core/index.ts';
import type { Locator } from './locator.ts';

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

export interface ControlStep {
  readonly _tag: 'Control';
  readonly fake: string;
  readonly control: string;
  readonly payload: unknown;
}

export interface ClickStep {
  readonly _tag: 'Click';
  readonly locator: Locator;
}

export interface TypeStep {
  readonly _tag: 'Type';
  readonly locator: Locator;
  readonly text: string;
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

const on = (machine: string, step: ControlStep): ControlStep => ({
  ...step,
  fake: `${machine}.${step.fake}`,
});

const click = (locator: Locator): ClickStep => ({ _tag: 'Click', locator });

const type = (locator: Locator, text: string): TypeStep => ({
  _tag: 'Type',
  locator,
  text,
});

const gap = (seconds: number): GapStep => ({ _tag: 'Gap', seconds });

export const Step = { control, on, click, type, gap };
