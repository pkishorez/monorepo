import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import type { Computer, Saved } from '../../logic/shared/index.ts';
import { reachable } from '../../logic/shared/index.ts';

export function SavedBanner({
  saved,
  onRetry,
  computer,
}: {
  readonly saved: Saved;
  readonly onRetry: () => void;
  readonly computer?: Computer | null;
}) {
  const at = saved.savedAt;
  if (!saved.online)
    return (
      <StaleBanner className="mt-3">
        You’re offline. Showing what this phone saved{' '}
        {at === null ? (
          'earlier'
        ) : (
          <b>
            <Freshness at={at} />
          </b>
        )}
        .
      </StaleBanner>
    );
  if (saved.failed !== null && saved.computers !== null)
    return (
      <StaleBanner
        variant="failed"
        className="mt-3"
        action={{ label: 'Retry', onClick: onRetry }}
      >
        Couldn’t refresh your Computers.
        {at !== null && (
          <>
            {' '}
            Showing what was saved <Freshness at={at} />.
          </>
        )}
      </StaleBanner>
    );
  if (computer && !reachable(saved, computer))
    return (
      <StaleBanner className="mt-3">
        {computer.name} is offline. This is its last report, from{' '}
        <b>
          <Freshness at={computer.lastSeen} />
        </b>
        . Changes you make here apply when it’s back.
      </StaleBanner>
    );
  return null;
}
