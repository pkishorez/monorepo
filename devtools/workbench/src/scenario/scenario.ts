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
   * Instances it adds one of its own, which goes once the Scenario passes.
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

/** One walkthrough of the real apps. */
export interface Scenario {
  readonly name: string;
  readonly playOn: (host: ScenarioHost) => Promise<void>;
}

/** Scenarios that belong together: they play at the same time. */
export interface Section {
  readonly name: string;
  /** One sentence on what they prove. */
  readonly about: string;
  /** By their ids, in the order they are shown. */
  readonly scenarios: Readonly<Record<string, Scenario>>;
}

/**
 * Every Scenario of a group of apps, the default export of the file its
 * workbench.ts names.
 *
 * The Sections play one after another, in this order.
 */
export type Sections = Readonly<Record<string, Section>>;

const nameOf = (what: What) => (typeof what === 'string' ? what : what.name);

const saying = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const runOn = ({ pictures, ask, join: joinPage }: ScenarioHost): Run => {
  const pages: Array<{ readonly page: Page; readonly browser: string | null }> =
    [];
  let steps = 0;
  const photograph = async () => {
    const taken = await Promise.all(
      pages.map(async ({ page, browser }, at) => {
        const file = `${steps}-${at + 1}.png`;
        const path = join(pictures, file);
        return page
          .screenshot({
            path,
            timeout: LONGEST_PICTURE,
            animations: 'disabled',
          })
          .then(
            () => [{ file, browser }],
            () => [],
          );
      }),
    );
    return taken.flat();
  };
  const started = (program: Program): Started => ({
    ...program,
    log: () => ask({ _tag: 'ReadLog', name: program.name }),
  });
  return {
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
      pages.push({ page, browser: name ?? null });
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
};

/**
 * Describes one walkthrough of the real apps, for one of the `Sections`.
 */
export const scenario = (
  name: string,
  play: (run: Run) => Promise<void>,
): Scenario => ({ name, playOn: (host) => play(runOn(host)) });
