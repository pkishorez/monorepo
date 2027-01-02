import type { Locator, Seen } from './locator.ts';

export interface ControlStep {
  readonly _tag: 'Control';
  readonly fake: string;
  readonly control: string;
  readonly payload: unknown;
  /** What it does, in plain words: the `title` of its payload, else its `description`. */
  readonly says?: string;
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

export interface ChooseStep {
  readonly _tag: 'Choose';
  readonly locator: Locator;
  readonly files: ReadonlyArray<File>;
}

export interface WaitForStep {
  readonly _tag: 'WaitFor';
  readonly seen: Seen;
}

/** One thing a Step does: what a person does, what they wait for, or what the outside does. */
export type Act =
  | ControlStep
  | ClickStep
  | HoldStep
  | TypeStep
  | ChooseStep
  | WaitForStep;

const click = (locator: Locator): ClickStep => ({ _tag: 'Click', locator });

const hold = (locator: Locator): HoldStep => ({ _tag: 'Hold', locator });

const type = (locator: Locator, text: string): TypeStep => ({
  _tag: 'Type',
  locator,
  text,
});

const choose = (locator: Locator, files: ReadonlyArray<File>): ChooseStep => ({
  _tag: 'Choose',
  locator,
  files,
});

const waitFor = (seen: Seen): WaitForStep => ({ _tag: 'WaitFor', seen });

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

const spaced = (name: string) =>
  name
    .replaceAll('.', ' ')
    .replace(
      /([a-z])([A-Z])/g,
      (_, end, start) => `${end} ${start.toLowerCase()}`,
    );

export const labelOf = (act: Act): string => {
  switch (act._tag) {
    case 'Control':
      return (
        act.says ??
        `${spaced(act.fake).toLowerCase()}: ${spaced(act.control).toLowerCase()}`
      );
    case 'Click':
      return `Taps ${quoted(act.locator)}`;
    case 'Hold':
      return `Holds ${quoted(act.locator)}`;
    case 'Type':
      return `Types “${act.text}”`;
    case 'Choose':
      return `Chooses ${act.files.map(({ name }) => `“${name}”`).join(', ')}`;
    case 'WaitFor':
      return `Waits for ${awaited(act.seen)}`;
  }
};

/**
 * What a Step does.
 *
 * `click`, `hold`, `type` and `choose` are a person's, where `hold` is a long press
 * or a right-click, and `choose` picks files in a file field; `waitFor` waits until something is seen; `on` runs a Fake's
 * control on one Machine. None is a delay: a Flow watched at a speed rests a
 * moment before each Step and each of a person's acts by itself. A Fake's own controls are acts too, by its `do`.
 */
export const Act = { click, hold, type, choose, waitFor, on };
