import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { openingsOf, progressOf, shotsOf } from '../shared/index.js';
import type { FakeAppShape } from '../shape.js';
import { Opening } from './opening.js';
import { ProgressBar, saidOf } from './progress.js';

const ROWS = ['w-56', 'w-64', 'w-48'];

export function Screens(self: ViewPropsOf<typeof FakeAppShape>) {
  const { model, send } = self;
  const shots = shotsOf(self);
  if (shots === undefined) return null;
  const refused = model.untaken ?? shots.refused;
  const isKnown = shots.scenes.length > 0;
  const progress = progressOf(shots.scenes);
  const actors = openingsOf(shots, 'isolated');

  return (
    <section aria-labelledby="screens" className="mt-8">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="screens" className="text-lede font-semibold">
            Screens
          </h2>
          <p className="text-label font-normal text-muted-foreground tabular-nums">
            {isKnown
              ? saidOf(progress)
              : refused === null
                ? 'Finding them…'
                : 'None found'}
          </p>
        </div>
        {shots.taking ? (
          <Button
            variant="secondary"
            className="min-w-44 shrink-0"
            onClick={() => send({ _tag: 'ShotsEndAsked' })}
          >
            Stop
          </Button>
        ) : (
          (isKnown || refused !== null) && (
            <Button
              className="min-w-44 shrink-0"
              onClick={() =>
                send({ _tag: 'ShotsAsked', scene: null, alone: false })
              }
            >
              Take all screenshots
            </Button>
          )
        )}
      </div>
      {isKnown && (
        <div className="mt-3">
          <ProgressBar {...progress} />
        </div>
      )}
      {refused !== null && (
        <div className="mt-4">
          <StaleBanner variant="failed">
            Couldn’t take screenshots. {refused}
          </StaleBanner>
        </div>
      )}
      {isKnown && (
        <SegmentedControl
          aria-label="Size"
          value={model.size}
          onValueChange={(size) =>
            size !== null && send({ _tag: 'SizeChosen', size })
          }
          className="mt-5 max-md:w-full"
        >
          <SegmentedControlItem value="mobile">Phone</SegmentedControlItem>
          <SegmentedControlItem value="desktop">Desktop</SegmentedControlItem>
        </SegmentedControl>
      )}
      <div className="mt-3 divide-y divide-border">
        {isKnown
          ? openingsOf(shots, 'app').map(({ opening, scenes }) => (
              <Opening
                key={opening.id}
                self={self}
                opening={opening}
                scenes={scenes}
              />
            ))
          : refused === null &&
            ROWS.map((width) => (
              <div key={width} className="flex flex-col gap-2 py-4">
                <Skeleton className={`h-4 ${width}`} />
                <Skeleton className="h-3 w-24" />
              </div>
            ))}
      </div>
      {actors.length > 0 && (
        <>
          <h3 className="mt-6 text-control font-semibold">Actors</h3>
          <div className="mt-1 divide-y divide-border">
            {actors.map(({ opening, scenes }) => (
              <Opening
                key={opening.id}
                self={self}
                opening={opening}
                scenes={scenes}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
