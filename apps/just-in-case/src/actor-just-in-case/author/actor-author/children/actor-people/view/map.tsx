import { lazy, Suspense, useSyncExternalStore } from 'react';
import { Theme } from '../../../../../view/shared/index.ts';
import type { Located } from '../logic/shared/index.ts';

const MapCanvas = lazy(() => import('./map-canvas.tsx'));

const never = () => () => {};

const useInBrowser = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

export function PeopleMap(props: {
  readonly located: ReadonlyArray<Located>;
  readonly selected: string | null;
  readonly flights: number;
  readonly onChoose: (from: string) => void;
}) {
  const { scheme } = Theme.useTheme();
  const inBrowser = useInBrowser();
  return (
    <div
      role="region"
      aria-label="Map"
      className="absolute inset-0 overflow-hidden bg-muted [&_.maplibregl-ctrl-attrib]:bg-background/85! [&_.maplibregl-ctrl-attrib]:text-muted-foreground [&_.maplibregl-ctrl-attrib_a]:text-muted-foreground [&_.maplibregl-ctrl-group]:bg-background! dark:[&_.maplibregl-ctrl-icon]:invert"
    >
      {inBrowser && (
        <Suspense fallback={null}>
          <MapCanvas {...props} dark={scheme === 'dark'} />
        </Suspense>
      )}
    </div>
  );
}
