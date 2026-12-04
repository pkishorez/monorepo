import { THEME_ATTRIBUTE } from '@kestack/web-platform/ui/foundations';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Toaster,
  createToaster,
} from '@kestack/web-platform/ui/components/toast';
import { Panel, useShownTheme } from '../../../shared/panel/index.ts';

/*
 * A Toaster of its own, so this page's toasts don't mix with any other,
 * and buttons that show a few kinds of toast. Toasts sit above the page,
 * outside the panel, so the Toaster is marked with the theme the page
 * shows.
 */

const toast = createToaster();

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export function Kinds() {
  const theme = useShownTheme();
  return (
    <Panel>
      <div className="flex flex-wrap justify-center gap-2 rounded-xl bg-muted/50 p-6">
        <Button
          variant="secondary"
          onClick={() => toast.success('Changes saved')}
        >
          Saved
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            toast('Message archived', {
              description: 'It moved to Archive.',
              action: { label: 'Undo', onAction: () => {} },
            })
          }
        >
          With an action
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            toast.error('Couldn’t save changes', {
              description: 'Check your connection and try again.',
            })
          }
        >
          Error
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            toast.promise(() => wait(2000), {
              loading: 'Uploading photos…',
              success: 'Photos uploaded',
              error: 'Upload failed',
            })
          }
        >
          Loading
        </Button>
      </div>
      <Toaster toaster={toast} {...{ [THEME_ATTRIBUTE]: theme }} />
    </Panel>
  );
}
