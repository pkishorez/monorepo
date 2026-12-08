import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { WAITS } from '../../../../../../server/rpc/contract/index.ts';
import { agoOf, dayOf } from '../../../../../view/shared/index.ts';
import {
  lastSeenOf,
  nowOf,
  openNowOf,
  opensAtOf,
  reachableOf,
  waitOf,
  type PresenceShape,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof PresenceShape>;

const waitFrom = (value: string) =>
  WAITS.find((days) => String(days) === value) ?? null;

export function Body(self: BodyProps) {
  const { model, send } = self;
  const lastSeen = lastSeenOf(self);
  const opensAt = opensAtOf(self);
  const now = nowOf(self);
  return (
    <section
      aria-label="When your letters open"
      className="flex flex-col gap-4"
    >
      {lastSeen === null || opensAt === null ? (
        <div aria-busy className="flex flex-col gap-2">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      ) : openNowOf(self) ? (
        <p className="max-w-prose font-letter text-lede text-pretty">
          You were last here {agoOf(lastSeen, now)}. Your letters are open now:
          the people you wrote to can read them. Coming back seals them again.
        </p>
      ) : (
        <p className="max-w-prose font-letter text-lede text-pretty">
          You were here {agoOf(lastSeen, now)}. If you don’t come back, your
          letters open on {dayOf(opensAt)}.
        </p>
      )}
      <div className="flex flex-col items-start gap-2">
        <span id="wait-label" className="text-caption text-muted-foreground">
          Open them after this long without a visit
        </span>
        <SegmentedControl
          aria-labelledby="wait-label"
          size="sm"
          value={String(waitOf(self))}
          disabled={model.changing}
          onValueChange={(value) => {
            const waitDays = value === null ? null : waitFrom(value);
            if (waitDays !== null) send({ _tag: 'WaitChosen', waitDays });
          }}
        >
          {WAITS.map((days) => (
            <SegmentedControlItem key={days} value={String(days)}>
              {days} days
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </div>
      {!reachableOf(self) && (
        <p className="text-caption text-muted-foreground">
          Can’t reach your vault right now. This is what this device last saw.
        </p>
      )}
      {model.problem !== null && (
        <p role="alert" className="text-caption text-destructive">
          {model.problem}
        </p>
      )}
    </section>
  );
}
