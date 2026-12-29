import type { Runtime, SavedSnapshot, Snapshot } from '../../core/index.ts';
import type {
  AnySetup,
  AnyView,
  LazyCode,
  OnLazyView,
} from '../../shared/app/index.ts';
import type {
  AnyRouted,
  Booted,
  StartedWith,
} from '../../shared/start/app/index.ts';
import type { MakeRenderer } from '../../shared/start/render/index.ts';

export interface Drawn<Node> {
  readonly redraw: (node: Node) => void;
  readonly unmount: () => void;
}

export interface AppProps {
  readonly fallback?: string;
  readonly saved?: SavedSnapshot;
  readonly onLazyView?: OnLazyView;
}

export interface BrowserViews {
  readonly counter: AnyView<any>;
  readonly list: AnyView<any>;
  readonly holding: AnyView<any>;
  readonly summing: AnyView<any>;
  readonly picking: AnyView<any>;
  readonly shelf: AnyView<any>;
  readonly lamp: AnyView<any>;
  readonly editor: AnyView<any>;
  readonly greeting: AnyView<any>;
}

export interface SuiteViews extends BrowserViews {
  readonly page: (ticker: AnyView<any>) => AnyView<any>;
}

export interface SuiteRouted {
  readonly app: AnyRouted;
  readonly bare: AnyRouted;
}

export interface RendererUnderTest<
  Node,
  App extends StartedWith<any> = StartedWith<any>,
> {
  readonly name: string;
  readonly views: SuiteViews;
  readonly routed: SuiteRouted;
  readonly app: (
    view: AnyView<any>,
    setup?: AnySetup,
  ) => (props?: AppProps) => Node;
  readonly lazyTicker: (options?: {
    readonly id?: string;
    readonly held?: Promise<void>;
  }) => AnyView<any> & LazyCode;
  readonly preload: (ids: Iterable<string>) => Promise<void>;
  readonly kabuki: (
    of: Runtime<any> | Snapshot<any>,
    view: AnyView<any>,
  ) => Node;
  readonly html: (node: Node) => string;
  readonly mount: (host: HTMLElement, node: Node) => Drawn<Node>;
  readonly hydrate: (host: HTMLElement, node: Node) => Drawn<Node>;
  readonly flush: (work?: () => unknown) => Promise<void>;
  readonly start: {
    readonly app: (name: string) => App;
    readonly boot: (app: App) => Promise<Booted<App>>;
    readonly makeRenderer: (
      made: Parameters<MakeRenderer<any>>[0],
    ) => ReturnType<MakeRenderer<any>>;
  };
  readonly pwa: () => Node;
}

export interface BrowserRenderer<Node> extends Pick<
  RendererUnderTest<Node>,
  'name' | 'routed' | 'app' | 'kabuki' | 'mount' | 'flush'
> {
  readonly views: BrowserViews;
}

export type AnyRenderer<Node> = BrowserRenderer<Node> | RendererUnderTest<Node>;
