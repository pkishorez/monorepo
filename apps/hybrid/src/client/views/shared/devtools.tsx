import { Suspense, lazy, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Start } from '@kestack/kabuki/next/start';
import type { AppRuntime } from '@kestack/kabuki/react/types';
import { DevtoolsDock } from '@kestack/devtools-kabuki/dock';

const KabukiInspector = lazy(() =>
  import('@kestack/devtools-kabuki/app').then((module) => ({
    default: module.KabukiInspector,
  })),
);

const useSeeking = (app: AppRuntime | null) =>
  useSyncExternalStore(
    (listener) => app?.subscribe(listener) ?? (() => {}),
    () => app?.seeking ?? null,
    () => null,
  );

export function Devtools({ children }: { readonly children: ReactNode }) {
  const runtime = Start.useRuntime();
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
