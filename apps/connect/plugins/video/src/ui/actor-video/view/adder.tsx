import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { Input } from '@kestack/web-platform/ui/components/input';
import type { Adding } from '../logic/shared/index.ts';

const describe = ({ target }: Adding) =>
  `It downloads on ${target.name}, one video at a time, to play from anywhere.`;

export function Adder({
  adding,
  onDraft,
  onPick,
  onSave,
  onDismiss,
}: {
  readonly adding: Adding | null;
  readonly onDraft: (url: string) => void;
  readonly onPick: (computer: string) => void;
  readonly onSave: () => void;
  readonly onDismiss: () => void;
}) {
  return (
    <Drawer
      open={adding !== null}
      onOpenChange={(open: boolean) => {
        if (!open) onDismiss();
      }}
    >
      <DrawerContent>
        <DrawerTitle>Save this video?</DrawerTitle>
        <DrawerDescription>
          {adding === null ? '' : describe(adding)}
        </DrawerDescription>
        <form
          id="video-add"
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
          }}
          className="flex flex-col gap-3"
        >
          <Input
            aria-label="Video link"
            value={adding?.url ?? ''}
            onValueChange={onDraft}
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
          />
          {adding !== null && adding.targets.length > 1 && (
            <ul aria-label="Save to" className="flex flex-wrap gap-1.5">
              {adding.targets.map((place) => (
                <li key={place.id}>
                  <Button
                    type="button"
                    size="sm"
                    variant={
                      place.id === adding.target.id ? 'primary' : 'secondary'
                    }
                    aria-pressed={place.id === adding.target.id}
                    onClick={() => onPick(place.id)}
                  >
                    {place.name}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </form>
        <DrawerActions>
          <DrawerClose render={<Button variant="secondary" />}>
            Not now
          </DrawerClose>
          <Button
            type="submit"
            form="video-add"
            disabled={adding === null || adding.url.trim() === ''}
          >
            Save
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
