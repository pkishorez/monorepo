import {
  CircleAlertIcon,
  DownloadIcon,
  MonitorIcon,
  MonitorOffIcon,
} from 'lucide-react';
import { useState } from 'react';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * One page in four moments: switch between them, and only the words change.
 */

const MOMENTS = {
  connecting: {
    label: 'Connecting',
    icon: <MonitorIcon />,
    title: 'Connecting…',
    text: 'Reaching Studio. The first time takes a moment.',
    progress: true,
  },
  starting: {
    label: 'Starting',
    icon: <DownloadIcon />,
    title: 'Getting Video ready…',
    text: 'Studio: Downloading 2 of 5.',
    progress: 0.4,
  },
  away: {
    label: 'Away',
    icon: <MonitorOffIcon />,
    title: 'Studio is away',
    text: 'Nothing from it is saved here yet.',
    action: 'Choose another Computer',
  },
  failed: {
    label: 'Failed',
    icon: <CircleAlertIcon />,
    title: 'Video isn’t working',
    text: 'On Studio: yt-dlp is not installed. Run: brew install yt-dlp',
    action: 'Reload',
  },
} as const;

type Moment = keyof typeof MOMENTS;

const KEYS = Object.keys(MOMENTS) as ReadonlyArray<Moment>;

/** The same page connecting, starting, away and failed. */
export function Moments() {
  const [moment, setMoment] = useState<Moment>('connecting');
  const said = MOMENTS[moment];
  return (
    <Panel>
      <SegmentedControl
        aria-label="Moment"
        value={moment}
        onValueChange={(next) => next !== null && setMoment(next as Moment)}
      >
        {KEYS.map((key) => (
          <SegmentedControlItem key={key} value={key}>
            {MOMENTS[key].label}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <div className="flex h-96 flex-col">
        <PageMessage
          icon={said.icon}
          title={said.title}
          progress={'progress' in said ? said.progress : false}
          action={
            'action' in said ? (
              <Button variant="secondary">{said.action}</Button>
            ) : undefined
          }
        >
          {said.text}
        </PageMessage>
      </div>
    </Panel>
  );
}
