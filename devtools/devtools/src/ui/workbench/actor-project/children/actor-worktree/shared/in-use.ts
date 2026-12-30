import { Schema } from 'effect';
import {
  inUseText,
  isAskedFor,
  isInUse,
  isOfTests,
} from '../../../../replica/index.js';
import type {
  Asked,
  WorkbenchBrowser,
  WorkbenchInstance,
} from '../../../../replica/index.js';
import { browserTitle } from './browser.js';
import { instanceTitle } from './place.js';
import type { Place } from './place.js';

export const Refused = Schema.Struct({
  message: Schema.String,
  byTests: Schema.Boolean,
});

export const refusedWith = (message: string): typeof Refused.Type => ({
  message,
  byTests: false,
});

export const unlessRefused = <Change extends object>(
  refused: typeof Refused.Type | null,
  change: () => Change,
) =>
  refused === null
    ? { model: { refused }, ...change() }
    : { model: { refused } };

const refusedByTests = (
  names: ReadonlyArray<string>,
): typeof Refused.Type | null =>
  names.length === 0 ? null : { message: inUseText(names), byTests: true };

export const changeRefused = ({ apps, instances }: Place, what: Asked) =>
  refusedByTests(
    instances
      .filter((one) => isInUse(one) && isAskedFor(what, one))
      .map((one) => {
        const app = apps.find(({ id }) => id === one.app);
        return app === undefined ? one.name : instanceTitle(app, one);
      }),
  );

export const startRefused = (place: Place, what: Asked) =>
  what._tag === 'Instance' ? changeRefused(place, what) : null;

export const closeRefused = (
  instances: ReadonlyArray<WorkbenchInstance>,
  browser: WorkbenchBrowser,
) => {
  const on = instances.find(
    ({ project, worktree, name }) =>
      project === browser.project &&
      worktree === browser.worktree &&
      name === browser.instance,
  );
  return refusedByTests(
    on !== undefined && isOfTests(browser, on) ? [browserTitle(browser)] : [],
  );
};

export type Owner = 'You' | 'YouInUse' | 'Tests';

export const ownerShown = (instance: WorkbenchInstance): Owner =>
  instance.isForTests ? 'Tests' : isInUse(instance) ? 'YouInUse' : 'You';
