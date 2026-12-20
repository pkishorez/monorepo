import { Effect, Exit } from 'effect';
import type { Scope } from 'effect';
import type { AnyActor } from '../../core/index.ts';
import { check as checking } from './check.ts';
import { start as starting } from './cursor.ts';
import { explore as exploring } from './explore.ts';
import type {
  CheckOptions,
  ExploreOptions,
  Explored,
  Mounted,
  MountedArgs,
  Steps,
} from './types.ts';

const callSite = (fn: Function): Error => {
  const site = new Error();
  Error.captureStackTrace?.(site, fn);
  return site;
};

const atSite = (site: Error, run: () => void): void => {
  try {
    run();
  } catch (error) {
    if (error instanceof Error && site.stack !== undefined)
      error.stack = `${error.name}: ${error.message}\n${site.stack.split('\n').slice(1).join('\n')}`;
    throw error;
  }
};

/**
 * The cursor after the mount, with no end check: its steps throw as
 * `make`'s do, and nothing is checked when the test ends.
 */
const start = <A extends AnyActor>(
  actor: A,
  ...[mounted]: MountedArgs<A>
): Steps<A> => starting(actor, mounted) as unknown as Steps<A>;

/**
 * Mount one Actor, as its parent would, for a test of its logic alone:
 * Messages through its Updates, no Worker or Command run, and its Children
 * there as data, spoken for with `childEmit`.
 *
 * When the scope closes with a success, the end check fails on an Emit not
 * acknowledged with `emitted`, and on a Command asked for that was neither
 * resolved nor acknowledged with `expectRunning`. It does not run when the
 * test has already failed.
 */
const make = <A extends AnyActor>(
  actor: A,
  ...mounted: MountedArgs<A>
): Effect.Effect<Steps<A>, never, Scope.Scope> => {
  const site = callSite(make);
  return Effect.acquireRelease(
    Effect.sync(() => start(actor, ...mounted)),
    (steps, exit) =>
      Exit.isSuccess(exit)
        ? Effect.sync(() =>
            atSite(site, () =>
              (steps as unknown as { finish(): void }).finish(),
            ),
          )
        : Effect.void,
  );
};

/**
 * Run generated Stories, and die with the first that fails, shrunk.
 *
 * Each step sends a Message from `messages`, or any the Actor's Schema
 * allows, or makes a move `props`, `workers` or `commands` give;
 * `invariant` is checked after the mount and each step, `transition` on
 * each Update. The failing Story is written as Story steps, with a token
 * to replay it.
 */
const check = <A extends AnyActor>(
  actor: A,
  mounted: Mounted<NoInfer<A>>,
  options?: NoInfer<CheckOptions<A>>,
): Effect.Effect<void> => checking(actor, mounted, options);

/**
 * Try every Story up to `depth` steps, breadth first.
 *
 * Each step sends one of `messages`, hands one of `props`, or reports for
 * a running Worker or Command; records alike share the rest. Throws on the
 * first failure, a shortest one, as Story steps to paste into a test, and
 * when more than `states` records are reached.
 */
const explore = <A extends AnyActor>(
  actor: A,
  mounted: Mounted<NoInfer<A>>,
  options: NoInfer<ExploreOptions<A>>,
): Explored => exploring(actor, mounted, options);

/**
 * Stories test one Actor's logic, pure: `make` gives a cursor whose steps
 * run its Updates, `start` the same with no end check, `check` runs
 * generated Stories, and `explore` every Story up to a depth.
 */
export const Story = { make, start, check, explore };
