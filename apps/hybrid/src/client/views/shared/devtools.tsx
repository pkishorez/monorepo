import { Suspense, lazy, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { AppRuntime, Attachment } from '@kestack/kabuki/react/types';
import { DevtoolsDock } from '@kestack/devtools-kabuki/dock';

const KabukiInspector = lazy(() =>
  import('@kestack/devtools-kabuki/app').then((module) => ({
    default: module.KabukiInspector,
  })),
);

const attached = {
  app: null as AppRuntime | null,
  listeners: new Set<() => void>(),
  set(app: AppRuntime | null) {
    attached.app = app;
    for (const listener of attached.listeners) listener();
  },
  subscribe(listener: () => void) {
    attached.listeners.add(listener);
    return () => attached.listeners.delete(listener);
  },
};

export const devtools: Attachment = (app) => {
  attached.set(app);
  return () => attached.set(null);
};

const useApp = () =>
  useSyncExternalStore(
    attached.subscribe,
    () => attached.app,
    () => null,
  );

const useSeeking = (app: AppRuntime | null) =>
  useSyncExternalStore(
    (listener) => app?.subscribe(listener) ?? (() => {}),
    () => app?.seeking ?? null,
    () => null,
  );

export function Devtools({ children }: { readonly children: ReactNode }) {
  const runtime = useApp();
  const seeking = useSeeking(runtime);
  return (
    <DevtoolsDock
      scrolls="window"
      storageKey="hybrid:devtools"
      status={
        seeking !== null && (
          <span
            title="Showing a past Step"
            className="block size-2 rounded-full bg-foreground ring-2 ring-background"
          >
            <span className="sr-only">Showing a past Step</span>
          </span>
        )
      }
      devtools={(layout) =>
        runtime && (
          <Suspense fallback={null}>
            <KabukiInspector runtime={runtime} overlay={layout === 'full'} />
          </Suspense>
        )
      }
    >
      {children}
    </DevtoolsDock>
  );
}
