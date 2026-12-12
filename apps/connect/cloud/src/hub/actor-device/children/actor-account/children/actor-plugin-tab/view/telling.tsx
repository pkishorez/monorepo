import type { ReactNode } from 'react';
import {
  CircleAlertIcon,
  CirclePauseIcon,
  CloudOffIcon,
  DownloadIcon,
  MonitorOffIcon,
} from 'lucide-react';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Message } from '../logic/shared/index.ts';

const ICONS: Readonly<Record<Message['about'], ReactNode>> = {
  starting: <DownloadIcon />,
  failed: <CircleAlertIcon />,
  stopped: <CirclePauseIcon />,
  page: <MonitorOffIcon />,
  nowhere: <CloudOffIcon />,
};

export function Telling({
  message,
  reloading,
  note,
  onReload,
  onRetry,
  onComputers,
}: {
  readonly message: Message;
  readonly reloading: boolean;
  readonly note: string | null;
  readonly onReload: () => void;
  readonly onRetry: () => void;
  readonly onComputers: () => void;
}) {
  const actions = {
    reload: (
      <Button disabled={reloading} onClick={onReload}>
        {reloading ? 'Reloading…' : 'Reload'}
      </Button>
    ),
    retry: (
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    ),
    computers: (
      <Button variant="secondary" onClick={onComputers}>
        Open Computers
      </Button>
    ),
  } as const;
  return (
    <PageMessage
      icon={ICONS[message.about]}
      title={message.title}
      progress={message.about === 'starting'}
      action={message.offers === null ? undefined : actions[message.offers]}
      note={note}
      className="pt-[calc(10.25rem+env(safe-area-inset-top))]"
    >
      {message.text}
    </PageMessage>
  );
}
