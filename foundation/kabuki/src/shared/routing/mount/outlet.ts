import type { LiveInstance } from '../../../core/index.ts';
import type { RouteNode } from '../router/index.ts';
import type { Joined, Mounted } from './tree.ts';
import type { TreeParts } from './types.ts';

/** Why a Route's Static Data did not load, as its error View is handed it. */
export class NotLoaded extends Error {
  constructor(
    readonly url: string,
    message: string,
  ) {
    super(message);
    this.name = 'NotLoaded';
  }
}

export type OutletShown<Parts extends TreeParts, V> =
  | { readonly _tag: 'Nothing' }
  | { readonly _tag: 'NotFound'; readonly path: string }
  | {
      readonly _tag: 'Failed';
      readonly route: Mounted<Parts, V>;
      readonly error: NotLoaded;
    }
  | { readonly _tag: 'Pending'; readonly route: Mounted<Parts, V> }
  | {
      readonly _tag: 'Child';
      readonly route: Mounted<Parts, V>;
      readonly instance: LiveInstance<any>;
    };

export const outletOf = <Parts extends TreeParts, V>(
  route: Joined<Parts, V>,
  props: unknown,
  children: unknown,
): OutletShown<Parts, V> => {
  const at = (props as { readonly route: RouteNode }).route;
  const child = at.child;
  if (!child)
    return at.notFound === null
      ? { _tag: 'Nothing' }
      : { _tag: 'NotFound', path: at.notFound };
  const below = route.children.get(
    child.name.slice(child.name.lastIndexOf('.') + 1),
  );
  if (!below) return { _tag: 'Nothing' };
  const data = child.data;
  if (data?._tag === 'Failed')
    return {
      _tag: 'Failed',
      route: below,
      error: new NotLoaded(data.url, data.message),
    };
  const instance = (
    children as Readonly<Record<string, LiveInstance<any> | undefined>>
  )[below.key];
  if (data?._tag === 'Loading' || !instance)
    return { _tag: 'Pending', route: below };
  return { _tag: 'Child', route: below, instance };
};

const warned = new Set<string>();

const development = () =>
  (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.['NODE_ENV'] !== 'production';

export const warnNoOutlet = ({ name }: { readonly name: string }): void => {
  if (!development() || warned.has(name)) return;
  warned.add(name);
  console.warn(
    `[@kestack/kabuki/routing] ${name || 'The root'}'s View has a child Route to draw but never drew <Router.Outlet />`,
  );
};

export const outsideMount = (what: string): Error =>
  new Error(
    `[@kestack/kabuki/routing] ${what} is drawn outside an app made by Router.mount`,
  );
