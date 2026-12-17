/* @jsxImportSource preact */
import { Component, createContext } from 'preact';
import type { ComponentChildren, ComponentType } from 'preact';
import { Suspense, useSyncExternalStore } from 'preact/compat';
import { useContext } from 'preact/hooks';
import type { LiveInstance } from '../../../core/index.ts';
import { keyOf } from '../../../shared/app/index.ts';
import { outletOf, outsideMount } from '../../../shared/routing/mount/index.ts';
import type {
  ErrorProps,
  Frame,
  Joined,
  TreeParts,
} from '../../../shared/routing/mount/index.ts';
import type { RouterModel } from '../../../shared/routing/router/index.ts';

type Layout<Match> = ComponentType<{
  readonly children: ComponentChildren;
  readonly match: Match;
}>;

export interface Parts extends TreeParts {
  readonly layout: Layout<this['Match']>;
  readonly error: ComponentType<ErrorProps>;
  readonly notFound: ComponentType<{ readonly path: string }>;
  readonly pending: ComponentChildren;
}

export type RouteView = ComponentType<{ readonly instance: LiveInstance<any> }>;

export type JoinedRoute = Joined<Parts, RouteView>;

export const FrameContext = createContext<
  (Frame & { readonly notFound: Parts['notFound'] }) | undefined
>(undefined);
export const ModelContext = createContext<RouterModel | undefined>(undefined);

interface Here {
  readonly instance: LiveInstance<any>;
  readonly route: JoinedRoute;
  readonly drew: { current: boolean };
}

export const HereContext = createContext<Here | undefined>(undefined);

export const useFrame = (what: string) => {
  const frame = useContext(FrameContext);
  if (!frame) throw outsideMount(what);
  return frame;
};

export const DefaultError = ({ error }: ErrorProps) => (
  <p role="alert">{error instanceof Error ? error.message : String(error)}</p>
);

export const DefaultNotFound = ({ path }: { readonly path: string }) => (
  <p>Not found: {path}</p>
);

interface BoundaryProps {
  readonly fallback: ComponentType<ErrorProps>;
  readonly children: ComponentChildren;
}

export class Boundary extends Component<
  BoundaryProps,
  { readonly failed: boolean; readonly error: unknown }
> {
  override state = { failed: false, error: undefined as unknown };
  static getDerivedStateFromError(error: unknown) {
    return { failed: true, error };
  }
  override render() {
    const Fallback = this.props.fallback;
    return this.state.failed ? (
      <Fallback
        error={this.state.error}
        retry={() => this.setState({ failed: false, error: undefined })}
      />
    ) : (
      this.props.children
    );
  }
}

const read = <T,>(instance: LiveInstance<any>, pick: () => T): T =>
  useSyncExternalStore(instance.subscribe, pick, pick);

/**
 * Where a View draws the Route under its own: that Route's View, its pending
 * element while its Static Data loads, its error View if it failed, or
 * `fallback` when there is none, as at a parent's own index.
 */
export function Outlet({
  fallback = null,
}: {
  readonly fallback?: ComponentChildren;
}) {
  const here = useContext(HereContext);
  const frame = useFrame('Router.Outlet');
  if (!here) throw outsideMount('Router.Outlet');
  here.drew.current = true;
  const { instance, route } = here;
  const props = read(instance, () => instance.props);
  const children = read(instance, () => instance.children);
  const shown = outletOf(route, props, children);
  switch (shown._tag) {
    case 'Nothing':
      return fallback;
    case 'NotFound':
      return <frame.notFound path={shown.path} />;
    case 'Failed': {
      const { route: failed, error } = shown;
      return (
        <failed.error error={error} retry={() => frame.retry(error.url)} />
      );
    }
    case 'Pending':
      return shown.route.pending ?? null;
    case 'Child': {
      const { route: below, instance: kid } = shown;
      return (
        <Boundary key={keyOf(kid)} fallback={below.error}>
          <Suspense fallback={below.pending ?? null}>
            <below.view instance={kid} />
          </Suspense>
        </Boundary>
      );
    }
  }
}
