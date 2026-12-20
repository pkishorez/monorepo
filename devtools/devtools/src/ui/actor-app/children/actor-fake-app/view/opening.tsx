import { useId, useRef } from 'react';
import { CameraIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Gallery } from '@kestack/web-platform/ui/blocks/gallery';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import { branchesOf, progressOf, shotsOf } from '../shared/index.js';
import type { FakeAppShape } from '../shape.js';
import type { Branch, PicturedScene } from '../shared/index.js';
import { CALM_CLASS, saidOf } from './progress.js';
import { Screen } from './screen.js';

type Self = ViewPropsOf<typeof FakeAppShape>;

const GRID = {
  mobile:
    'grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] @2xl/page:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]',
  desktop: 'grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))]',
} as const;

export function Opening({
  self,
  opening,
  scenes,
}: {
  readonly self: Self;
  readonly opening: PicturedScene;
  readonly scenes: ReadonlyArray<PicturedScene>;
}) {
  const { model, send } = self;
  const section = useRef<HTMLElement>(null);
  const isTaking = shotsOf(self)?.taking === true;
  const isOpen = model.unfolded.includes(opening.id);
  const screens = scenes.length === 1 ? '1 screen' : `${scenes.length} screens`;

  const fold = (next: boolean) => {
    send({ _tag: 'OpeningFolded', opening: opening.id, isOpen: next });
    if (!next)
      requestAnimationFrame(() =>
        section.current?.scrollIntoView({ block: 'nearest' }),
      );
  };

  return (
    <section ref={section} aria-label={opening.name}>
      <Collapsible open={isOpen} onOpenChange={fold}>
        <div className="sticky top-0 z-sticky -mx-2 flex items-center gap-3 bg-background px-2 py-3">
          <CollapsibleTrigger className="min-h-11 flex-1 flex-row-reverse justify-end gap-3 text-foreground">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-control font-semibold text-pretty">
                {opening.name}
              </span>
              <span className="text-caption font-normal text-muted-foreground tabular-nums">
                {screens} · {saidOf(progressOf(scenes))}
              </span>
            </span>
          </CollapsibleTrigger>
          <Button
            size="sm"
            variant="secondary"
            aria-label={`Take all screenshots of “${opening.name}”`}
            disabled={isTaking}
            className={CALM_CLASS}
            onClick={() =>
              send({ _tag: 'ShotsAsked', scene: opening.id, alone: false })
            }
          >
            <CameraIcon aria-hidden />
            <span>
              Take all
              <span className="hidden @2xl/page:inline"> screenshots</span>
            </span>
          </Button>
        </div>
        <CollapsiblePanel className="pt-2 pb-10 @2xl/page:pl-7">
          <Gallery>
            <div className="flex flex-col gap-10">
              {branchesOf(scenes).map((branch) => (
                <Steps
                  key={branch.scenes[0]!.id}
                  self={self}
                  branch={branch}
                  isTaking={isTaking}
                />
              ))}
            </div>
          </Gallery>
        </CollapsiblePanel>
      </Collapsible>
    </section>
  );
}

function Steps({
  self: { model, send },
  branch: { after, scenes },
  isTaking,
}: {
  readonly self: Self;
  readonly branch: Branch;
  readonly isTaking: boolean;
}) {
  const heading = useId();
  return (
    <section
      aria-labelledby={after === null ? undefined : heading}
      className="flex flex-col gap-3"
    >
      {after !== null && (
        <header>
          <h3
            id={heading}
            className="text-label font-semibold text-pretty first-letter:uppercase"
          >
            {scenes[0]!.name}
          </h3>
          <p className="text-caption text-pretty text-muted-foreground">
            After “{after.name}”
          </p>
        </header>
      )}
      <ul className={`grid gap-x-4 gap-y-6 ${GRID[model.size]}`}>
        {scenes.map((scene) => (
          <li key={scene.id}>
            <Screen
              scene={scene}
              size={model.size}
              isTaking={isTaking}
              onTake={() =>
                send({ _tag: 'ShotsAsked', scene: scene.id, alone: true })
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
