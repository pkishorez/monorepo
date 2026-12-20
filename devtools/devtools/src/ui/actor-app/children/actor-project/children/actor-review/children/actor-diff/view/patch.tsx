import { Diff } from '@kestack/web-platform/ui/blocks/code';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { DiffShape } from '../shape.js';
import {
  failureOf,
  languageOf,
  loadingOf,
  patchesIn,
} from '../shared/index.js';

type Self = ViewPropsOf<typeof DiffShape>;

const LINES = [72, 54, 88, 40, 66, 80, 35, 60, 74, 48];

export function Patch(self: Self & { readonly path: string }) {
  if (loadingOf(self)) return <Lines />;
  const failure = failureOf(self);
  if (failure !== null)
    return <p className="p-4 text-caption text-destructive">{failure}</p>;
  const patch = patchesIn(self).get(self.path) ?? '';
  if (patch === '')
    return (
      <p className="p-4 text-caption text-muted-foreground">
        No lines changed: the file was renamed, or its mode changed.
      </p>
    );
  return <Diff patch={patch} language={languageOf(self.path)} />;
}

function Lines() {
  return (
    <div aria-busy aria-label="Loading the diff" className="flex flex-col">
      <Skeleton className="mx-3 my-2 h-3 w-48" />
      {LINES.map((width, at) => (
        <div key={at} className="flex h-5 items-center gap-3 px-3">
          <Skeleton className="h-3 w-6 shrink-0" />
          <Skeleton className="h-3" style={{ width: `${width}%` }} />
        </div>
      ))}
    </div>
  );
}
