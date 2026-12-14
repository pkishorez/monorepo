import type { ComponentType, ReactNode } from 'react';
import type { Layer } from 'effect';
import type { Needs } from '../../../core/index.ts';
import type { Attachment } from '../../../react/index.ts';
import { PwaProvider, pwaIncluded } from '../../../pwa/public.ts';
import type { Adapter, Navigation, StaticData } from '../../routing/public.ts';
import type { Routed } from '../../routing/types.ts';

/** What the Document is drawn with: `#root`, as its children, to put in `<body>`. */
export interface DocumentProps {
  readonly children: ReactNode;
}

/** Any app `Router.mount` gave. */
export type AnyRouted = Pick<
  Routed<any, any>,
  'actor' | 'routes' | 'startAt' | 'preload'
> &
  ((props: { readonly instance: any }) => ReactNode);

type ServedByStart = Adapter | StaticData | Navigation;

/** What an app's Route Actors Require that Start does not give: the Layer `Start.app` asks for. */
export type NeedsOf<R> = R extends { readonly actor: infer A }
  ? Exclude<Needs<A>, ServedByStart>
  : never;

type LayerOption<N> = [N] extends [never]
  ? { readonly layer?: Layer.Layer<never, never, never> }
  : { readonly layer: Layer.Layer<N, never, never> };

/** What `Start.app` takes. */
export type AppOptions<R extends AnyRouted> = {
  /** The app: what `Router.mount(routes, tree)` gave. */
  readonly routed: R;
  /** What the app is called in the browser, as a devtool lists it; a hot reload carries its Snapshot on under it. */
  readonly name?: string;
  /** The HTML around `#root`, drawn once at the build and never hydrated; `Start.Document` by default. */
  readonly document?: ComponentType<DocumentProps>;
  /**
   * What sits around the app inside `#root`, drawn and hydrated with it.
   *
   * By default it registers the PWA's Service Worker, when the app is one; an
   * `around` of its own puts `PwaProvider` in itself, as web-platform's does.
   */
  readonly around?: (app: ReactNode) => ReactNode;
  /** What the App Shell's `#root` shows until the app draws: in its HTML, so it paints before any script runs. */
  readonly loading?: ReactNode;
  /** What runs beside the app in the browser, such as a devtool. */
  readonly attach?: ReadonlyArray<Attachment>;
} & LayerOption<NeedsOf<R>>;

/** The app, its Document and what its Actors Require: what `src/app.tsx` default-exports. */
export interface StartApp {
  readonly '~start': StartParts;
}

export interface StartParts {
  readonly routed: AnyRouted;
  readonly layer: Layer.Layer<any, never, never> | undefined;
  readonly name: string | undefined;
  readonly document: ComponentType<DocumentProps> | undefined;
  readonly around: (app: ReactNode) => ReactNode;
  readonly loading: ReactNode;
  readonly attach: ReadonlyArray<Attachment> | undefined;
}

const withPwa = (app: ReactNode): ReactNode =>
  pwaIncluded() ? <PwaProvider>{app}</PwaProvider> : app;

/**
 * The app, its Document and what its Actors Require in the browser:
 * `export default Start.app({ routed: App, layer })` in `src/app.tsx`.
 *
 * Leaving out a Capability a Route Actor Requires is a type error.
 */
export const app = <R extends AnyRouted>(options: AppOptions<R>): StartApp => {
  const { routed, name, document, around, loading, attach } = options;
  const { layer } = options as { readonly layer?: Layer.Layer<any> };
  return {
    '~start': {
      routed,
      layer: layer as Layer.Layer<any, never, never> | undefined,
      name,
      document,
      around: around ?? withPwa,
      loading: loading ?? null,
      attach,
    },
  };
};

export const partsOf = (exported: StartApp): StartParts => {
  const parts = (exported as Partial<StartApp> | null | undefined)?.['~start'];
  if (!parts)
    throw new Error(
      '[@kestack/kabuki/start] the app module must default-export Start.app({ … })',
    );
  return parts;
};
