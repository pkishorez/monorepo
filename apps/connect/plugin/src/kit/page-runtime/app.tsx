import {
  Component,
  type ComponentType,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { Effect, Fiber, Stream, SubscriptionRef } from 'effect';
import { GestureProvider } from '@kestack/use-gesture';
import { type PageHost, PageHostProvider } from '../page.js';
import type { Loaded } from './code.js';
import { type Loading, type PagePhase, phaseOf } from './phase.js';
import type { Reaching } from './reach.js';
import { type PageChrome, type PageSource, pageLayer } from './ui-host.js';

export interface FrameProps {
  readonly phase: PagePhase;
  readonly children?: ReactNode;
}

export type Frame = ComponentType<FrameProps>;

export interface PageAppProps {
  readonly source: PageSource;
  readonly Frame: Frame;
  readonly chrome: PageChrome;
  readonly onReload?: () => void;
}

const reachingStore = (source: PageSource) => {
  let now = Effect.runSync(SubscriptionRef.get(source.reaching));
  const heard = new Set<() => void>();
  let fiber: Fiber.Fiber<void> | null = null;
  return {
    get: () => now,
    subscribe: (hear: () => void) => {
      heard.add(hear);
      fiber ??= Effect.runFork(
        Stream.runForEach(SubscriptionRef.changes(source.reaching), (next) =>
          Effect.sync(() => {
            now = next;
            for (const each of heard) each();
          }),
        ),
      );
      return () => {
        heard.delete(hear);
        if (heard.size > 0 || fiber === null) return;
        Effect.runFork(Fiber.interrupt(fiber));
        fiber = null;
      };
    },
  };
};

const useReaching = (source: PageSource): Reaching => {
  const store = useMemo(() => reachingStore(source), [source]);
  return useSyncExternalStore(store.subscribe, store.get, store.get);
};

class Crashed extends Component<
  { readonly onCrash: (why: string) => void; readonly children: ReactNode },
  { readonly crashed: boolean }
> {
  override state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  override componentDidCatch(error: unknown) {
    this.props.onCrash(error instanceof Error ? error.message : String(error));
  }

  override render() {
    return this.state.crashed ? null : this.props.children;
  }
}

const reload = () => location.reload();

const leaveFor = (url: string) => {
  if (window.top !== window) window.open(url, '_blank', 'noopener');
  else location.assign(url);
};

const useStyles = (css: string | null) => {
  useEffect(() => {
    if (css === null) return;
    const style = document.createElement('style');
    style.dataset['connectPlugin'] = '';
    style.textContent = css;
    document.head.appendChild(style);
    return () => {
      style.remove();
    };
  }, [css]);
};

const useAskAgainWhenBack = (source: PageSource) => {
  useEffect(() => {
    const again = () => {
      if (document.visibilityState === 'visible') Effect.runFork(source.reask);
    };
    window.addEventListener('online', again);
    window.addEventListener('focus', again);
    document.addEventListener('visibilitychange', again);
    return () => {
      window.removeEventListener('online', again);
      window.removeEventListener('focus', again);
      document.removeEventListener('visibilitychange', again);
    };
  }, [source]);
};

const useLoading = (
  source: PageSource,
  reaching: Reaching,
  onReload: () => void,
) => {
  const [loading, setLoading] = useState<Loading>({ _tag: 'Idle' });
  const latestWantedHash = useRef<string | null>(null);
  useEffect(() => {
    if (reaching._tag !== 'Reached' || reaching.reached.code === null) return;
    const code = reaching.reached.code;
    if (loading._tag === 'Loaded') {
      if (reaching.live && loading.loaded.hash !== code.hash) onReload();
      return;
    }
    if (loading._tag === 'Loading' && loading.hash === code.hash) return;
    if (loading._tag === 'Failed' && loading.crashed) return;
    latestWantedHash.current = code.hash;
    setLoading({ _tag: 'Loading', hash: code.hash });
    void Effect.runPromise(
      source.load(code, reaching.reached).pipe(
        Effect.match({
          onSuccess: (loaded): Loading => ({ _tag: 'Loaded', loaded }),
          onFailure: ({ why, away }): Loading => ({
            _tag: 'Failed',
            hash: code.hash,
            why,
            away,
            crashed: false,
          }),
        }),
      ),
    ).then((next) => {
      if (latestWantedHash.current === code.hash) setLoading(next);
    });
  }, [source, reaching]);
  return [loading, setLoading] as const;
};

export function PageApp({
  source,
  Frame,
  chrome,
  onReload = reload,
}: PageAppProps) {
  const reaching = useReaching(source);
  const [loading, setLoading] = useLoading(source, reaching, onReload);
  useAskAgainWhenBack(source);
  const loaded: Loaded | null =
    loading._tag === 'Loaded' ? loading.loaded : null;
  useStyles(loaded?.css ?? null);
  const reached = reaching._tag === 'Reached' ? reaching.reached : null;
  const title = reached?.title ?? null;
  useEffect(() => {
    if (title !== null) document.title = title;
  }, [title]);
  const host = useMemo<PageHost | null>(
    () =>
      loaded === null || reached === null
        ? null
        : { layer: pageLayer(source, chrome, loaded, reached) },
    [loaded, source, chrome, reached?.computers[0]?.id],
  );
  const phase = phaseOf(reaching, loading, {
    signIn: (url) => {
      if (url === null) Effect.runFork(source.reask);
      else leaveFor(url);
    },
    retry: () => {
      if (loading._tag === 'Failed') setLoading({ _tag: 'Idle' });
      Effect.runFork(source.reask);
    },
  });
  return (
    <Frame phase={phase}>
      {phase._tag === 'Ready' && loaded !== null && host !== null ? (
        <Crashed
          onCrash={(why) =>
            setLoading({
              _tag: 'Failed',
              hash: loaded.hash,
              why,
              away: false,
              crashed: true,
            })
          }
        >
          <GestureProvider>
            <PageHostProvider host={host}>
              <loaded.page.Page />
            </PageHostProvider>
          </GestureProvider>
        </Crashed>
      ) : null}
    </Frame>
  );
}
