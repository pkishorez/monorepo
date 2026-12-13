import type { ReactNode } from 'react';
import { CloudOffIcon, MonitorIcon, WifiOffIcon } from 'lucide-react';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import type { Reach } from '../../shared/index.js';

const said = (
  title: string,
  device: string,
  reach: Reach,
): {
  readonly icon: ReactNode;
  readonly says: string;
  readonly text: string;
  readonly progress: boolean;
} => {
  switch (reach._tag) {
    case 'Offline':
      return {
        icon: <WifiOffIcon />,
        says: `This ${device} is offline`,
        text: `Nothing is saved here yet. ${title} opens once you’re back online.`,
        progress: false,
      };
    case 'Silent':
      return {
        icon: <CloudOffIcon />,
        says: 'Connect isn’t answering',
        text: `${title} opens by itself once it does.`,
        progress: true,
      };
    case 'Answers':
      return {
        icon: <MonitorIcon />,
        says: 'Connecting…',
        text: 'Reaching your Computers. The first time takes a moment.',
        progress: true,
      };
  }
};

export function NotOpenedYet({
  title,
  device,
  reach,
}: {
  readonly title: string;
  readonly device: string;
  readonly reach: Reach;
}) {
  const { icon, says, text, progress } = said(title, device, reach);
  return (
    <PageMessage
      icon={icon}
      title={says}
      progress={progress}
      className="h-full"
    >
      {text}
    </PageMessage>
  );
}
