import { directive } from 'lit-html/directive.js';
import type { DirectiveResult } from 'lit-html/directive.js';
import {
  PwaStatus,
  pwaActions,
  pwaVersion,
  startPwa,
} from '../../../shared/pwa/page/index.ts';
import type { PwaService, PwaVersion } from '../../../shared/pwa/page/index.ts';
import { Placed, onceDrawn } from '../view/index.ts';
import type { Self } from '../view/index.ts';
import { pageValue, readRef } from './value.ts';

const started = pageValue<PwaService | null>(null);

const UNSUPPORTED = PwaStatus.Unsupported();

const starting = onceDrawn(() => {
  const stop = startPwa(started.set);
  return () => {
    started.set(null);
    stop();
  };
});

class ProviderDirective extends Placed {
  protected readonly at = undefined;

  render(app: unknown): unknown {
    this.follow(starting);
    return app;
  }
}

/**
 * Draws the app, and registers the service worker once it is on the page,
 * never on a server: `around: (app) => pwaProvider(app)`.
 *
 * It gives `readPwa` its status. Draw it once, around the whole app.
 */
export const pwaProvider: (app: unknown) => DirectiveResult =
  directive(ProviderDirective);

/**
 * The PWA's status with `checkForUpdate` and `applyUpdate`, and the `version`
 * this page runs, read by a View.
 *
 * `status` is `Unsupported` on a server and until `pwaProvider` has started;
 * `version` is known from the first draw.
 */
export const readPwa = (
  self: Self,
): {
  readonly status: PwaStatus;
  readonly version: PwaVersion;
  readonly checkForUpdate: () => Promise<void>;
  readonly applyUpdate: () => Promise<void>;
} => {
  const pwa = self.place.read([started.follow], started.now, () => null);
  return {
    status: readRef(self, pwa?.status, UNSUPPORTED),
    version: pwaVersion(),
    ...pwaActions(pwa),
  };
};
