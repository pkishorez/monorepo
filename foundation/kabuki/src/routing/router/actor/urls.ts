import type { AnyRoute } from '../../page/index.ts';
import type { RoutesLike } from '../contract/index.ts';

export const urlsOf = <Route extends AnyRoute>(routes: RoutesLike<Route>) => {
  const { base } = routes.options;
  const href = (route: Route) => {
    const path = routes.path(route);
    return base && path === '/' ? base : `${base}${path}`;
  };
  const inside = (url: string): string | undefined => {
    if (!base) return url;
    if (url === base) return '/';
    if (url.startsWith(`${base}/`)) return url.slice(base.length);
    if (url.startsWith(`${base}?`)) return `/${url.slice(base.length)}`;
    return undefined;
  };
  const same = (a: Route, b: Route) => routes.path(a) === routes.path(b);
  const shows = (url: string, route: Route) => {
    const written = routes.path(route);
    if (url === written) return true;
    const [path, query = ''] = url.split('?');
    const [want, wanted = ''] = written.split('?');
    if (path !== want) return false;
    const reads = new URLSearchParams(wanted);
    const read = new URLSearchParams(
      Array.from(new URLSearchParams(query)).filter(([name]) =>
        reads.has(name),
      ),
    );
    return read.toString() === reads.toString();
  };
  const withBase = (url: string) => {
    if (!base) return url;
    if (url === '/') return base;
    return url.startsWith('/?') ? `${base}${url.slice(1)}` : `${base}${url}`;
  };
  const start = () => routes.read('/').route;
  const notFound = (route: Route) =>
    ({ _tag: 'NotFound', path: routes.path(route) }) as unknown as Route;
  return { href, inside, same, shows, withBase, start, notFound };
};

export type Urls<Route extends AnyRoute> = ReturnType<typeof urlsOf<Route>>;
