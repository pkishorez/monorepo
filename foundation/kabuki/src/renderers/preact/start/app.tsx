/* @jsxImportSource preact */
import type { ComponentChildren, ComponentType } from 'preact';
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
  readonly children: ComponentChildren;
}

/** Any app Preact's `Router.mount` gave. */
export type PreactRouted = AnyRouted &
  ((props: { readonly instance: any }) => ComponentChildren);

/** What `Start.app` takes. */
export type AppOptions<R extends PreactRouted> = SharedOptions<
  R,
  ComponentType<DocumentProps>,
  ComponentChildren
>;

export type StartParts = SharedParts<
  PreactRouted,
  ComponentType<DocumentProps>,
  ComponentChildren
>;

/** The app, its Document and what its Actors Require: what `src/app.tsx` default-exports. */
export type StartApp = StartedWith<StartParts>;

const withPwa = (app: ComponentChildren): ComponentChildren =>
  pwaIncluded() ? <PwaProvider>{app}</PwaProvider> : app;

export const aroundOf = ({ around = withPwa }: StartParts) => around;

/**
 * The app, its Document and what its Actors Require in the browser:
 * `export default Start.app({ routed: App, layer })` in `src/app.tsx`.
 *
 * Leaving out a Capability a Route Actor Requires is a type error.
 */
export const app = <R extends PreactRouted>(options: AppOptions<R>): StartApp =>
  partsFrom(options);
