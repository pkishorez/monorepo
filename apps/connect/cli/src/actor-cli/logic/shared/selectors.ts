import type { InstanceOf } from '@kestack/kabuki/types';
import type { CliShape } from './shape.js';

type Model = InstanceOf<typeof CliShape>['model'];

const MOST_BACKOFF = 60_000;

export const backoffAfter = (refusals: number, first: number) =>
  refusals <= 1 ? 0 : Math.min(first * 2 ** (refusals - 2), MOST_BACKOFF);

const AGAIN_WITHIN = 60_000;

export const refusalsAfterSignOut = (model: Model, at: number) =>
  model.signIn.at !== null && at - model.signIn.at < AGAIN_WITHIN
    ? model.signIn.refusals + 1
    : 1;

export const localsOf = (model: {
  readonly routes: Readonly<
    Record<
      string,
      { readonly port: number | null; readonly token: string | null }
    >
  >;
}) =>
  Object.fromEntries(
    Object.entries(model.routes).map(([plugin, { port, token }]) => [
      plugin,
      port === null || token === null ? null : { port, token },
    ]),
  );
