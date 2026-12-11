import { Suspense, lazy } from 'react';
import type { ReactNode } from 'react';
import { Start } from '@kestack/kabuki/start';
import { DevtoolsDock } from '@kestack/web-platform/recipes/devtools';

const KabukiInspector = lazy(() =>
  import('@kestack/devtools-kabuki/app').then((module) => ({
    default: module.KabukiInspector,
  })),
);

export function Devtools({ children }: { readonly children: ReactNode }) {
  const runtime = Start.useRuntime();
  return (
    <DevtoolsDock
      scrolls="window"
      storageKey="kabuki-start:devtools"
      status={
        runtime !== null &&
        runtime.seeking !== null && (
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
