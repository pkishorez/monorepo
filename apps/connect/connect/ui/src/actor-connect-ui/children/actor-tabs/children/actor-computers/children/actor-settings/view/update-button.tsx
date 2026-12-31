import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@kestack/web-platform/ui/components/drawer';
import { restartsLine } from '../../../../../shared/index.ts';
import type { AppUpdate } from '../../../../../shared/index.ts';

const shownAs = ({ isUpdating, problem }: AppUpdate) => {
  if (isUpdating) return { tone: 'busy', word: 'Updating…' } as const;
  return problem === null
    ? ({ tone: 'waiting', word: 'Update' } as const)
    : ({ tone: 'failed', word: 'Not updated' } as const);
};

export function UpdateButton({
  update,
  onUpdate,
}: {
  readonly update: AppUpdate;
  readonly onUpdate: () => void;
}) {
  const { restarts, isUpdating, problem } = update;
  const { tone, word } = shownAs(update);
  return (
    <Drawer>
      <DrawerTrigger
        disabled={isUpdating}
        render={<Button size="sm" variant="secondary" />}
        aria-label="Update Connect"
        aria-description={word}
      >
        <StatusDot tone={tone} />
        {word}
      </DrawerTrigger>
      <DrawerContent>
        <DrawerTitle>Update Connect</DrawerTitle>
        <DrawerDescription>
          {restartsLine(update)}
          {restarts.length > 0 &&
            ' Your Computers are away for about a minute.'}
        </DrawerDescription>
        {problem !== null && (
          <p role="alert" className="text-label text-pretty text-destructive">
            {problem}
          </p>
        )}
        <DrawerActions>
          <DrawerClose render={<Button />} onClick={onUpdate}>
            Update now
          </DrawerClose>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
