import type { Layer } from 'effect';
import type { Needs } from '../../../core/index.ts';
import type { AnyView, Attachment } from '../../app/index.ts';
import type { MountedRoutes } from '../../routing/mount/index.ts';
import type {
  Adapter,
  Navigation,
  StaticData,
} from '../../routing/router/index.ts';

/** Any app `Router.mount` gave, as far as Start reads it. */
export type AnyRouted = AnyView<any> &
  Pick<MountedRoutes<any>, 'routes' | 'startAt' | 'preload'>;

type ServedByStart = Adapter | StaticData | Navigation;

/** What an app's Route Actors Require that Start does not give: the Layer `Start.app` asks for. */
export type NeedsOf<R> = R extends { readonly actor: infer A }
  ? Exclude<Needs<A>, ServedByStart>
  : never;

type LayerOption<N> = [N] extends [never]
  ? { readonly layer?: Layer.Layer<never, never, never> }
  : { readonly layer: Layer.Layer<N, never, never> };

/** What `Start.app` takes, whatever its renderer: `Document` is how it writes the Document, and `Element` what it draws. */
export type AppOptions<R extends AnyRouted, Document, Element> = {
  /** The app: what `Router.mount(routes, tree)` gave. */
  readonly routed: R;
  /** What the app is called in the browser, as a devtool lists it; a hot reload carries its Snapshot on under it. */
  readonly name?: string;
  /** The HTML around `#root`, drawn once at the build and never hydrated; `Start.Document` by default. */
  readonly document?: Document;
  /**
   * What sits around the app inside `#root`, drawn and hydrated with it.
   *
   * By default it registers the PWA's Service Worker, when the app is one; an
   * `around` of its own puts `PwaProvider` in itself, as web-platform's does.
   */
  readonly around?: (app: Element) => Element;
  /** What the App Shell's `#root` shows until the app draws: in its HTML, so it paints before any script runs. */
  readonly loading?: Element;
  /** What runs beside the app in the browser, such as a devtool. */
  readonly attach?: ReadonlyArray<Attachment>;
} & LayerOption<NeedsOf<R>>;

/** What an app said of itself in `Start.app`, as Start and its renderer read it. */
export interface StartParts<Routed extends AnyRouted, Document, Element> {
  readonly routed: Routed;
  readonly layer: Layer.Layer<any, never, never> | undefined;
  readonly name: string | undefined;
  readonly document: Document | undefined;
  readonly around: ((app: Element) => Element) | undefined;
  readonly loading: Element | undefined;
  readonly attach: ReadonlyArray<Attachment> | undefined;
}

export type AnyParts = StartParts<AnyRouted, any, any>;

/** An app with its Document and its Layer, made by a renderer's `Start.app`. */
export interface StartedWith<Parts> {
  readonly '~start': Parts;
}

export const partsFrom = <R extends AnyRouted, Document, Element>(
  options: AppOptions<R, Document, Element>,
): StartedWith<StartParts<R, Document, Element>> => {
  const { routed, layer, name, document, around, loading, attach } =
    options as AppOptions<R, Document, Element> & {
      readonly layer?: Layer.Layer<any>;
    };
  return {
    '~start': { routed, layer, name, document, around, loading, attach },
  };
};

export const partsOf = <Parts>(exported: StartedWith<Parts>): Parts => {
  const parts = (exported as Partial<StartedWith<Parts>> | null | undefined)?.[
    '~start'
  ];
  if (!parts)
    throw new Error(
      '[@kestack/kabuki/start] the app module must default-export Start.app({ … })',
    );
  return parts;
};
