import { preload } from '../../../shared/app/index.ts';
import { app } from './app.ts';
import { lazy, make } from './draw/index.ts';

/**
 * How an Actor is drawn: `make` draws one; `lazy` loads a View's code the
 * first time it is drawn; `preload` loads the lazy Views made with these
 * ids; `app` turns the root's View into the whole app, to draw anywhere.
 */
export const View = { make, lazy, preload, app };
