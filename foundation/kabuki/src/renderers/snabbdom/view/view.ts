import { preload } from '../../../shared/app/index.ts';
import { app } from './app.ts';
import { lazy, make, partWith } from './draw/index.ts';

/**
 * How an Actor is drawn: `make` draws one; `lazy` loads a View's code the
 * first time it is drawn; `preload` loads the lazy Views made with these
 * ids; `part` draws what is no Actor's; `app` runs the root's View as the
 * whole app.
 */
export const View = { make, lazy, preload, part: partWith, app };
