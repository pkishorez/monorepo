import {
  headOf,
  scrollKeeper,
  writeHead,
} from '../../shared/routing/mount/index.ts';
import type { Frame, RouterState } from '../../shared/routing/mount/index.ts';
import type { Routes } from '../../shared/routing/route/index.ts';
import { askBeforeClose, register } from '../../shared/routing/router/index.ts';
import type {
  Blocker,
  Move,
  RouterModel,
} from '../../shared/routing/router/index.ts';
import type { Hooks } from './hooks.ts';

export const routingHooks = ({
  useEffect,
  useFrame,
  useLayoutEffect,
  useLive,
  useModel,
  useRef,
  useState,
}: Pick<Hooks, 'useEffect' | 'useLayoutEffect' | 'useRef' | 'useState'> & {
  readonly useFrame: (what: string) => Frame;
  readonly useLive: () => boolean;
  readonly useModel: () => RouterModel;
}) => ({
  useRouter: <R = Routes<any>>(): RouterState<R> =>
    useFrame('useRouter').state(useModel()),

  useBlocker: (
    when: boolean | ((to: { url: string; kind: Move['kind'] }) => boolean),
  ): Blocker => {
    const live = useLive();
    const [blocker, show] = useState<Blocker>({ state: 'idle' });
    const latest = useRef(when);
    latest.current = when;
    useEffect(
      () => (live ? register({ when: () => latest.current, show }) : undefined),
      [live],
    );
    const always = when === true;
    useEffect(
      () => (live && always ? askBeforeClose() : undefined),
      [live, always],
    );
    return blocker;
  },

  useHead: (routes: Routes<any>, model: RouterModel): void => {
    const live = useLive();
    const head = headOf(routes, model);
    useEffect(() => {
      if (live) writeHead(head);
    }, [head.key, live]);
  },

  useScroll: (
    shown: { readonly current: RouterModel },
    navigating: boolean,
  ): void => {
    const live = useLive();
    const [scroll] = useState(() => scrollKeeper(shown));
    const { key } = shown.current.entries[shown.current.at]!;
    useEffect(() => (live ? scroll.listen() : undefined), [live]);
    useLayoutEffect(() => {
      if (live) scroll.settle(shown.current, navigating);
    }, [key, navigating, live]);
  },
});
