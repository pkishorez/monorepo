import type { ComponentType, ReactNode } from 'react';
import { pwaIncluded } from '../../../shared/pwa/page/index.ts';
import { partsFrom } from '../../../shared/start/app/index.ts';
import type {
  AnyRouted,
  AppOptions as SharedOptions,
  StartedWith,
  StartParts as SharedParts,
} from '../../../shared/start/app/index.ts';
import { PwaProvider } from '../pwa/index.ts';

/** What the Document is drawn with: `#root`, as its children, to put in `<body>`. */
export interface DocumentProps {
  readonly children: ReactNode;
}

/** Any app React's `Router.mount` gave. */
export type ReactRouted = AnyRouted &
  ((props: { readonly instance: any }) => ReactNode);

/** What `Start.app` takes. */
export type AppOptions<R extends ReactRouted> = SharedOptions<
  R,
  ComponentType<DocumentProps>,
  ReactNode
>;

export type StartParts = SharedParts<
  ReactRouted,
  ComponentType<DocumentProps>,
  ReactNode
>;

/** The app, its Document and what its Actors Require: what `src/app.tsx` default-exports. */
export type StartApp = StartedWith<StartParts>;

const withPwa = (app: ReactNode): ReactNode =>
  pwaIncluded() ? <PwaProvider>{app}</PwaProvider> : app;

export const aroundOf = ({ around = withPwa }: StartParts) => around;

/**
 * The app, its Document and what its Actors Require in the browser:
 * `export default Start.app({ routed: App, layer })` in `src/app.tsx`.
 *
 * Leaving out a Capability a Route Actor Requires is a type error.
 */
export const app = <R extends ReactRouted>(options: AppOptions<R>): StartApp =>
  partsFrom(options);
