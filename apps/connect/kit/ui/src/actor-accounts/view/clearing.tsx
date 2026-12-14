import { CircleAlertIcon, EraserIcon } from 'lucide-react';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { Button } from '@kestack/web-platform/ui/components/button';

export function Clearing({
  title,
  failed,
  onReload,
}: {
  readonly title: string;
  readonly failed: string | null;
  readonly onReload: () => void;
}) {
  return (
    <PageMessage
      icon={failed === null ? <EraserIcon /> : <CircleAlertIcon />}
      title={
        failed === null ? `Clearing ${title}…` : `Couldn’t clear all of it`
      }
      progress={failed === null}
      action={
        failed === null ? undefined : <Button onClick={onReload}>Reload</Button>
      }
      className="h-full"
    >
      {failed ?? 'The page reloads by itself.'}
    </PageMessage>
  );
}
