import { useState } from 'react';
import { Button } from '../../components/button/index.ts';
import {
  Drawer,
  DrawerActions,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '../../components/drawer/index.ts';

const moment = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** A change that was refused, in the words of the app. */
export type NotSavedChange = {
  /** What is wrong: "“Buy milk” is not saved". */
  readonly title: string;
  readonly why: string;
  /** What the person tried to do: "Mark it done". */
  readonly tried: string;
  /** Where it had to go, such as the name of a computer. */
  readonly on: string;
  /** When they did it, in ms since the epoch. */
  readonly at: number;
};

export type NotSavedProps = {
  /** The change it is open on, or null while it is shut. */
  readonly change: NotSavedChange | null;
  readonly onClose: () => void;
  readonly onDiscard: () => void;
  readonly onRetry: () => void;
};

/** A Drawer on one change that was refused: why, what was tried, and to try it again or let it go. */
export function NotSaved({
  change,
  onClose,
  onDiscard,
  onRetry,
}: NotSavedProps) {
  const [last, setLast] = useState(change);
  if (change !== null && change.at !== last?.at) setLast(change);
  const shown = change ?? last;
  return (
    <Drawer
      open={change !== null}
      onOpenChange={(next: boolean) => {
        if (!next) onClose();
      }}
    >
      {shown !== null && (
        <DrawerContent>
          <DrawerTitle>{shown.title}</DrawerTitle>
          <DrawerDescription>{shown.why}</DrawerDescription>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 py-3 text-control">
            {[
              ['You tried to', shown.tried],
              ['On', shown.on],
              ['When', moment.format(shown.at)],
            ].map(([name, value]) => (
              <div key={name} className="contents">
                <dt className="text-muted-foreground">{name}</dt>
                <dd className="min-w-0 wrap-anywhere">{value}</dd>
              </div>
            ))}
          </dl>
          <DrawerActions>
            <Button variant="secondary" onClick={onDiscard}>
              Discard
            </Button>
            <Button onClick={onRetry}>Try again</Button>
          </DrawerActions>
        </DrawerContent>
      )}
    </Drawer>
  );
}
