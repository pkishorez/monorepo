import { type ComponentType, type ReactNode, useEffect, useState } from 'react';
import { Layer } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { QueryCache } from '@kestack/kabuki/query';
import { Kabuki, View } from '@kestack/kabuki/react';
import { browser, Loading, Page, Router } from '@kestack/kabuki/routing';
import { type PageParts, usePageHost } from './page.tsx';

export interface TreeParts {
  readonly page: unknown;
  readonly live: unknown;
  readonly View: unknown;
}

type Drawn = ComponentType<{ readonly instance: unknown }>;

export const tree = (
  contract: { readonly name: string },
  given: TreeParts,
): PageParts => {
  const name = contract.name;
  const PageView = given.View as Drawn;
  const Root = Page.define({ pages: { [name]: given.page } } as never) as any;
  const RootLive = Root.build({ pages: { [name]: given.live } });
  const routes = Router.define(Root) as any;

  function Shown({ instance }: { readonly instance: unknown }): ReactNode {
    return instance === undefined ? null : <PageView instance={instance} />;
  }

  const RootView = View.make(RootLive, (self: any) => (
    <Shown instance={self.children[name]} />
  ));
  const RouterView = Router.view(routes, RootView as never) as any;

  function Drawn() {
    const host = usePageHost();
    const [runtime, setRuntime] = useState<Runtime<any> | null>(null);
    useEffect(() => {
      const made = Runtime.make(RouterView.actor, {
        layer: Layer.mergeAll(
          host.router ?? browser(),
          Loading.memory(routes, routes.loaders({})),
          QueryCache.layer(),
          host.layer,
        ),
        input: RouterView.startAt(),
      } as never);
      setRuntime(made);
      return () => {
        setRuntime(null);
        void made.dispose();
      };
    }, [host]);
    return runtime === null ? null : <Kabuki of={runtime} view={RouterView} />;
  }

  return { Page: Drawn };
};
