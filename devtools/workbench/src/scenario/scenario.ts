import { readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative } from 'node:path';
import type { Page } from 'playwright-core';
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

/** What a Scenario does with the Workbench; its pages are Playwright's own. */
export interface Run {
  /**
   * Builds and starts apps by the names of the workbench.ts, in this order, or
   * an Instance again; waits until each answers.
   */
  readonly start: <const W extends ReadonlyArray<What>>(
    ...what: W
  ) => Promise<StartedEach<W>>;
  /** Stops an app or an Instance, and keeps its data. */
  readonly stop: (what: What) => Promise<void>;
  /** Opens one more browser on a web app, with a sign-in of its own. */
  readonly browser: (on: What) => Promise<Page>;
  /** Names what is done next, and takes a picture of every browser after it. */
  readonly step: <A>(name: string, work: () => Promise<A>) => Promise<A>;
  /** Changes code, by a path from the workbench.ts and the one text to replace. */
  readonly edit: (file: string, from: string, to: string) => Promise<void>;
  /** The folder an Instance keeps its data in. */
  readonly data: (what: What) => Promise<string>;
}

/** What plays a Scenario: DevTools, or a test's pretend one. */
export interface ScenarioHost {
  readonly folder: string;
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

const nameOf = (what: What) => (typeof what === 'string' ? what : what.name);

const saying = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const editIn =
  (folder: string): Run['edit'] =>
  async (file, from, to) => {
    const path = join(folder, file);
    const inside = relative(folder, path);
    if (inside.startsWith('..') || isAbsolute(inside))
      throw new Error(`${file} is outside this worktree.`);
    const [before, ...after] = (await readFile(path, 'utf8')).split(from);
    if (before === undefined || after.length !== 1)
      throw new Error(
        `${file} has "${from}" ${after.length} times: name a text it has once.`,
      );
    await writeFile(path, `${before}${to}${after[0]}`);
  };

const runOn = ({
  folder,
  pictures,
  ask,
  join: joinPage,
}: ScenarioHost): Run => {
  const pages: Array<Page> = [];
  let steps = 0;
  const photograph = async () => {
    const taken = await Promise.all(
      pages.map(async (page, at) => {
        const file = `${steps}-${at + 1}.png`;
        const path = join(pictures, file);
        return page
          .screenshot({
            path,
            timeout: LONGEST_PICTURE,
            animations: 'disabled',
          })
          .then(
            () => [file],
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
    browser: async (on) => {
      const page = await joinPage(
        await ask({ _tag: 'OpenBrowser', on: nameOf(on) }),
      );
      pages.push(page);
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
    edit: editIn(folder),
    data: (what) => ask({ _tag: 'FindData', name: nameOf(what) }),
  };
};

/**
 * Describes one walkthrough of the real apps, the default export of a file in
 * the `scenarios` folder of the workbench.ts.
 */
export const scenario = (
  name: string,
  play: (run: Run) => Promise<void>,
): Scenario => ({ name, playOn: (host) => play(runOn(host)) });
