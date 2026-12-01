import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { useState } from 'react';
import { AppColors, Panel, useClock } from '../../../shared/panel/index.ts';

/*
 * The two variants, in the neutrals a banner falls back to and in an
 * app's colors; and a failed refresh whose Retry runs, then fails again.
 */

const AGO = 4 * 60_000;

/** When the copy was saved, once the page runs. */
const Saved = ({ now }: { readonly now: number | null }) =>
  now === null ? '…' : <Freshness at={now - AGO} />;

function Both({ now }: { readonly now: number | null }) {
  return (
    <div className="space-y-2">
      <StaleBanner>
        You’re offline. Showing what this phone saved{' '}
        <b>
          <Saved now={now} />
        </b>
        .
      </StaleBanner>
      <StaleBanner
        variant="failed"
        action={{ label: 'Retry', onClick: () => {} }}
      >
        Couldn’t refresh your Computers. Showing what this phone saved{' '}
        <b>
          <Saved now={now} />
        </b>
        .
      </StaleBanner>
    </div>
  );
}

/** Stale and failed, without and with an app's colors. */
export function Variants() {
  const now = useClock();
  return (
    <Panel>
      <div className="space-y-4">
        <div className="space-y-2">
          <p className="text-caption text-muted-foreground">Its own neutrals</p>
          <Both now={now} />
        </div>
        <div className="space-y-2">
          <p className="text-caption text-muted-foreground">
            With an app’s colors
          </p>
          <AppColors>
            <Both now={now} />
          </AppColors>
        </div>
      </div>
    </Panel>
  );
}

/** A refresh that failed: Retry is off while it tries again, which fails too. */
export function Retry() {
  const now = useClock();
  const [trying, setTrying] = useState(false);
  const [tries, setTries] = useState(0);
  const retry = () => {
    setTrying(true);
    setTimeout(() => {
      setTrying(false);
      setTries((count) => count + 1);
    }, 1200);
  };
  return (
    <Panel>
      <AppColors>
        <StaleBanner
          variant="failed"
          action={{
            label: trying ? 'Retrying…' : 'Retry',
            onClick: retry,
            disabled: trying,
          }}
        >
          {tries === 0 ? 'Couldn’t' : 'Still couldn’t'} refresh your Computers.
          Showing what this phone saved{' '}
          <b>
            <Saved now={now} />
          </b>
          .
        </StaleBanner>
      </AppColors>
    </Panel>
  );
}
