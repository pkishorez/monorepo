import type { ReactNode } from 'react';
import {
  CircleAlertIcon,
  CircleArrowUpIcon,
  CirclePauseIcon,
  CloudOffIcon,
  DownloadIcon,
  MonitorIcon,
  MonitorOffIcon,
  PlusIcon,
  WifiOffIcon,
} from 'lucide-react';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Message } from '../logic/shared/index.js';

const ICONS: Readonly<Record<Message['about'], ReactNode>> = {
  computer: <MonitorOffIcon />,
  connecting: <MonitorIcon />,
  starting: <DownloadIcon />,
  offline: <WifiOffIcon />,
  silent: <CloudOffIcon />,
  failed: <CircleAlertIcon />,
  stopped: <CirclePauseIcon />,
  outdated: <CircleArrowUpIcon />,
  nowhere: <PlusIcon />,
};

export function Telling({
  message,
  reloading,
  refused,
  onPick,
  onReload,
  onConnect,
}: {
  readonly message: Message;
  readonly reloading: boolean;
  readonly refused: string | null;
  readonly onPick: () => void;
  readonly onReload: () => void;
  readonly onConnect: () => void;
}) {
  const actions = {
    pick: (
      <Button variant="secondary" onClick={onPick}>
        Choose another Computer
      </Button>
    ),
    reload: (
      <Button disabled={reloading} onClick={onReload}>
        {reloading ? 'Reloading…' : 'Reload'}
      </Button>
    ),
    connect: (
      <Button variant="secondary" onClick={onConnect}>
        Open Connect
      </Button>
    ),
  } as const;
  return (
    <PageMessage
      icon={ICONS[message.about]}
      title={message.title}
      progress={message.progress}
      action={message.offers === null ? undefined : actions[message.offers]}
      note={
        message.offers === 'reload' && refused !== null
          ? `Couldn’t reload it. ${refused}`
          : undefined
      }
      className="h-full"
    >
      {message.text}
    </PageMessage>
  );
}
