import { join } from 'node:path';
import type { Page } from 'playwright-core';
import type { BrowserKind } from '../browser-kind.ts';
import type {
  Joined,
  Program,
  ScenarioAnswers,
  ScenarioCall,
} from './contract.ts';

const LONGEST_PICTURE = 10_000;

/** One Instance a Scenario started. */
export interface Started extends Program {
  /** What it printed in its latest run, its build included. */
  readonly log: () => Promise<string>;
  /**
   * Waits until it prints this, and gives back the last of it: its first group,
   * or all of it.
   */
  readonly printed: (what: RegExp) => Promise<string>;
}

type What = string | Started;

type StartedEach<W extends ReadonlyArray<What>> = W extends readonly [What]
  ? Started
  : { readonly [K in keyof W]: Started };

/** How a browser of a Scenario is opened. */
export interface BrowserHow {
  readonly name?: string;
  readonly kind?: BrowserKind;
}

/** What a Scenario does with the Workbench; its pages are Playwright's own. */
export interface Run {
  /**
   * Starts apps by the names of the workbench.ts, in this order, or an Instance
   * again; waits until each answers.
   *
   * An app that already runs this code is left as it is. Of one with many
   * Instances it adds one of its own, which goes when the Scenario ends.
   */
  readonly start: <const W extends ReadonlyArray<What>>(
    ...what: W
  ) => Promise<StartedEach<W>>;
  /** Stops an Instance this Scenario added, and keeps its data. */
  readonly stop: (what: What) => Promise<void>;
  /**
   * Opens one more browser on a web app, with a sign-in of its own.
   *
   * Its name, such as `Phone`, is shown under its pictures. It is Chrome,
   * unless its `kind` is `Safari`: Safari's own engine, as an iPhone has it.
   */
  readonly browser: (on: What, how?: BrowserHow) => Promise<Page>;
  /** Names what is done next, and takes a picture of every browser after it. */
  readonly step: <A>(name: string, work: () => Promise<A>) => Promise<A>;
  /** The folder an Instance keeps its data in. */
  readonly data: (what: What) => Promise<string>;
}

/** What plays a Scenario: DevTools, or a test's pretend one. */
export interface ScenarioHost {
  readonly pictures: string;
  readonly ask: <C extends ScenarioCall>(
    call: C,
  ) => Promise<ScenarioAnswers[C['_tag']]>;
  readonly join: (browser: Joined) => Promise<Page>;
}

/** What a Setup hands to what is after it, as text: it goes from one program to another. */
type Given = string | null;

/**
 * What Scenarios share: played once for all that are after it, such as
 * signing in and connecting a Computer.
 *
 * What it returns goes to each of them. Its browsers close as it ends; the
 * Instances it added stay until the last Scenario after it has ended.
 */
export interface Setup<A> {
  readonly id: string;
  readonly name: string;
  readonly after: Setup<unknown> | null;
  readonly playOn: (host: ScenarioHost, given: Given) => Promise<Given>;
  /** Only its type is used: what it returns. */
  readonly returns?: A;
}

/** One walkthrough of the real apps. */
export interface Scenario {
  readonly name: string;
  /** One sentence on what it proves. */
  readonly about: string;
  /** Every Setup it comes after, the first played first. */
  readonly setups: ReadonlyArray<Setup<unknown>>;
  /** Whether its Setups are played for it alone. */
  readonly isAlone: boolean;
  readonly playOn: (host: ScenarioHost, given: Given) => Promise<void>;
}

/** Scenarios that belong together, as one part of the story. */
export interface Section {
  readonly name: string;
  /** One sentence on what they prove. */
  readonly about: string;
  /** By their ids, in the order they are shown. */
  readonly scenarios: Readonly<Record<string, Scenario>>;
}

/**
 * Every Scenario of a group of apps, the default export of the file its
 * workbench.ts names, in the order they are shown.
 */
export type Sections = Readonly<Record<string, Section>>;

const nameOf = (what: What) => (typeof what === 'string' ? what : what.name);

const saying = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const STARTED = '$started';

const runOn = (
  { pictures, ask, join: joinPage }: ScenarioHost,
  given: Given,
) => {
  const pages: Array<{
    readonly page: Page;
    readonly browser: string | null;
    readonly kind: BrowserKind;
  }> = [];
  let steps = 0;
  const photograph = async () => {
    const taken = await Promise.all(
      pages.map(async ({ page, browser, kind }, at) => {
        const file = `${steps}-${at + 1}.png`;
        const path = join(pictures, file);
        return page
          .screenshot({
            path,
            timeout: LONGEST_PICTURE,
            animations: 'disabled',
          })
          .then(
            () => [{ file, browser, kind }],
            () => [],
          );
      }),
    );
    return taken.flat();
  };
  const started = (program: Program): Started => {
    const one: Started & { readonly toJSON: () => unknown } = {
      ...program,
      toJSON: () => ({ [STARTED]: program }),
      log: () => ask({ _tag: 'ReadLog', name: program.name }),
      printed: ({ source }: RegExp) =>
        ask({ _tag: 'WaitForPrinted', name: program.name, pattern: source }),
    };
    return one;
  };
  const run: Run = {
    start: async <const W extends ReadonlyArray<What>>(...what: W) => {
      const all = await ask({ _tag: 'Start', what: what.map(nameOf) });
      const each = all.map(started);
      return (what.length === 1 ? each[0] : each) as StartedEach<W>;
    },
    stop: async (what) => {
      await ask({ _tag: 'Stop', what: nameOf(what) });
    },
    browser: async (on, { name, kind = 'Chrome' } = {}) => {
      const page = await joinPage(
        await ask({ _tag: 'OpenBrowser', on: nameOf(on), kind }),
      );
      pages.push({ page, browser: name ?? null, kind });
      return page;
    },
    step: async (name, work) => {
      steps++;
      await ask({ _tag: 'BeginStep', name });
      const end = async (problem: string | null) =>
        ask({ _tag: 'EndStep', problem, pictures: await photograph() });
      try {
        const answer = await work();
        await end(null);
        return answer;
      } catch (error) {
        await end(saying(error));
        throw error;
      }
    },
    data: (what) => ask({ _tag: 'FindData', name: nameOf(what) }),
  };
  const read: unknown =
    given === null
      ? undefined
      : JSON.parse(given, (_, value) =>
          value?.[STARTED] === undefined ? value : started(value[STARTED]),
        );
  return { run, read };
};

/** Describes what Scenarios share, on its own or after another Setup. */
export const setup = <A, Before = undefined>(
  {
    id,
    name,
    after = null,
  }: {
    /** Its name in files and in what DevTools is told, such as `with-a-computer`. */
    readonly id: string;
    readonly name: string;
    readonly after?: Setup<Before> | null;
  },
  play: (run: Run, before: Before) => Promise<A>,
): Setup<A> => ({
  id,
  name,
  after,
  playOn: async (host, given) => {
    const { run, read } = runOn(host, given);
    return JSON.stringify(await play(run, read as Before)) ?? null;
  },
});

const setupsBefore = (
  last: Setup<unknown> | null,
): ReadonlyArray<Setup<unknown>> =>
  last === null ? [] : [...setupsBefore(last.after), last];

/**
 * Describes one walkthrough of the real apps, for one of the `Sections`.
 *
 * `after` names the Setup it starts from. `isAlone` plays its Setups for it
 * alone, for one that changes what they made, such as by signing out.
 */
export const scenario = <Before = undefined>(
  {
    name,
    about,
    after = null,
    isAlone = false,
  }: Pick<Scenario, 'name' | 'about'> & {
    readonly after?: Setup<Before> | null;
    readonly isAlone?: boolean;
  },
  play: (run: Run, before: Before) => Promise<void>,
): Scenario => ({
  name,
  about,
  setups: setupsBefore(after),
  isAlone,
  playOn: (host, given) => {
    const { run, read } = runOn(host, given);
    return play(run, read as Before);
  },
});
