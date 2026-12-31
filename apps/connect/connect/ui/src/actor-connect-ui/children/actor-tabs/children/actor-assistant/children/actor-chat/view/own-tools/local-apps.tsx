import { Button } from '@kestack/web-platform/ui/components/button';
import { AppToAdd } from '../../../../../../view/shared/index.ts';
import { Card } from '../cards/card.tsx';
import type { AskProps } from '../cards/props.ts';

export function AskToAdd({
  ask: { app, folder, isNew },
  self,
  isOff,
  onDecide,
}: AskProps<'AddApp'>) {
  return (
    <Card label="Add this App?">
      <p className="text-label text-muted-foreground">Add this App?</p>
      <AppToAdd
        app={app}
        folder={folder}
        isNew={isNew}
        computer={self.props.computer.name}
      />
      <div className="flex gap-2">
        <Button disabled={isOff} onClick={() => onDecide(true)}>
          Add
        </Button>
        <Button
          variant="quiet"
          disabled={isOff}
          onClick={() => onDecide(false)}
        >
          Not now
        </Button>
      </div>
    </Card>
  );
}
