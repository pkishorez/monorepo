import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogBar,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Input } from '@kestack/web-platform/ui/components/input';

import { isAddress } from '../logic/shared/index.js';

export function AddressDialog({
  url,
  onType,
  onChoose,
  onClose,
}: {
  readonly url: string;
  readonly onType: (url: string) => void;
  readonly onChoose: () => void;
  readonly onClose: () => void;
}) {
  return (
    <Dialog open phone="top" onOpenChange={(open) => open || onClose()}>
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            onChoose();
          }}
        >
          <DialogBar>
            <DialogTitle>Where does the app run?</DialogTitle>
            <Button type="submit" disabled={!isAddress(url)}>
              Take pictures
            </Button>
          </DialogBar>
          <DialogDescription>
            Start it on its fakes first, then give its address here.
          </DialogDescription>
          <Input
            aria-label="Address of the app"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={url}
            onChange={(event) => onType(event.target.value)}
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}
