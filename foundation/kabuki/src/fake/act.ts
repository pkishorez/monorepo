import { written } from './locator.ts';
import type { Locator, Seen } from './locator.ts';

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

export interface HoldStep {
  readonly _tag: 'Hold';
  readonly locator: Locator;
}

export interface TypeStep {
  readonly _tag: 'Type';
  readonly locator: Locator;
  readonly text: string;
}

export interface WaitStep {
  readonly _tag: 'Wait';
  readonly seconds: number;
}

export interface WaitForStep {
  readonly _tag: 'WaitFor';
  readonly seen: Seen;
  /** The most seconds it may take, on the world's clock. */
  readonly within: number;
}

/** One thing a Step does: what a person does, what they wait for, or what the outside does. */
export type Act =
  | ControlStep
  | ClickStep
  | HoldStep
  | TypeStep
  | WaitStep
  | WaitForStep;

const LONGEST_WAIT = 30;

const click = (locator: Locator): ClickStep => ({ _tag: 'Click', locator });

const hold = (locator: Locator): HoldStep => ({ _tag: 'Hold', locator });

const type = (locator: Locator, text: string): TypeStep => ({
  _tag: 'Type',
  locator,
  text,
});

const wait = (seconds: number): WaitStep => ({ _tag: 'Wait', seconds });

const waitFor = (
  seen: Seen,
  { within = LONGEST_WAIT }: { readonly within?: number } = {},
): WaitForStep => ({ _tag: 'WaitFor', seen, within });

const on = (machine: string, step: ControlStep): ControlStep => ({
  ...step,
  fake: `${machine}.${step.fake}`,
});

const quoted = ({ value, name }: Locator) => `“${name ?? value}”`;

const awaited = (seen: Seen): string => {
  if (seen._tag === 'Locator') return quoted(seen);
  switch (seen.is) {
    case 'absent':
      return `${quoted(seen.locator)} to go`;
    case 'disabled':
      return `${quoted(seen.locator)} to be off`;
    case 'there':
      return quoted(seen.locator);
    default:
      return `${quoted(seen.locator)} to say “${seen.expected}”`;
  }
};

export const labelOf = (act: Act): string => {
  switch (act._tag) {
    case 'Control':
      return `${act.fake}: ${act.control}`;
    case 'Click':
      return `Taps ${quoted(act.locator)}`;
    case 'Hold':
      return `Holds ${quoted(act.locator)}`;
    case 'Type':
      return `Types “${act.text}”`;
    case 'Wait':
      return `Stays ${act.seconds} s`;
    case 'WaitFor':
      return `Waits for ${awaited(act.seen)}`;
  }
};

export const signatureOf = (act: Act): string => {
  switch (act._tag) {
    case 'Control':
      return `${labelOf(act)} ${JSON.stringify(act.payload)}`;
    case 'Click':
    case 'Hold':
    case 'Type':
      return `${labelOf(act)} in ${written(act.locator)}`;
    default:
      return labelOf(act);
  }
};

/**
 * What a Step does.
 *
 * `click`, `hold` and `type` are a person's, where `hold` is a long press or a
 * right-click; `waitFor` waits until something is seen,
 * and `wait` stays that many seconds; `on` runs a Fake's control on one
 * Machine. A Fake's own controls are acts too, by its `do`.
 */
export const Act = { click, hold, type, wait, waitFor, on };
