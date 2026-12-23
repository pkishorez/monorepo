import { useState } from 'react';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import {
  List,
  ListCaption,
  ListDot,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { shownComputers } from './computers.ts';
import type { AppComputers, Computer } from './computers.ts';

const isAway = ({ reachable }: Computer) => !reachable;

const awayLine = (all: ReadonlyArray<Computer>) => {
  const away = all.filter(isAway);
  if (away.length === 0) return 'Everything in one list';
  if (away.length === all.length) return 'None can be reached';
  return `${away.map(({ name }) => name).join(', ')} can’t be reached`;
};

/**
 * The button at the top left of an App: which Computers it shows, and a list
 * to change that.
 */
export function ComputersButton({
  computers,
  onChoose,
}: {
  /** What `Computers.read()` gives; nothing is drawn while it is `null`. */
  readonly computers: AppComputers | null;
  /** The Computer picked, or `null` for all. */
  readonly onChoose: (computerId: string | null) => void;
}) {
  const [isOpen, setOpen] = useState(false);
  if (computers === null || computers.all.length === 0) return null;
  const { all, chosen } = computers;
  const shown = shownComputers(computers);
  const [only] = shown;
  const label =
    shown.length === 1 && only !== undefined ? only.name : 'All Computers';
  const pick = (computerId: string | null) => {
    setOpen(false);
    if (computerId !== chosen) onChoose(computerId);
  };
  return (
    <>
      <Button
        variant="ghost"
        className="min-w-0 shrink"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <StatusDot tone={shown.some(isAway) ? 'idle' : 'ready'} />
        <span className="truncate">{label}</span>
        <ChevronDownIcon aria-hidden />
      </Button>
      <Drawer open={isOpen} onOpenChange={setOpen}>
        <DrawerContent>
          <DrawerTitle>Show from</DrawerTitle>
          <List aria-label="Computers" navigable>
            {all.length > 1 && (
              <ListItem divider="dot">
                <button
                  {...ROW_DATA}
                  type="button"
                  className={rowClass({ lines: 2 })}
                  aria-pressed={chosen === null}
                  onClick={() => pick(null)}
                >
                  <ListDot tone={all.some(isAway) ? 'idle' : 'ready'} />
                  <ListText>
                    <ListTitle>All Computers</ListTitle>
                    <ListCaption>{awayLine(all)}</ListCaption>
                  </ListText>
                  {chosen === null && (
                    <CheckIcon aria-hidden className="size-4" />
                  )}
                </button>
              </ListItem>
            )}
            {all.map((computer) => {
              const isChosen = shown.length === 1 && only === computer;
              return (
                <ListItem key={computer.computerId} divider="dot">
                  <button
                    {...ROW_DATA}
                    type="button"
                    className={rowClass({ lines: 2 })}
                    aria-pressed={isChosen}
                    onClick={() => pick(computer.computerId)}
                  >
                    <ListDot tone={isAway(computer) ? 'idle' : 'ready'} />
                    <ListText>
                      <ListTitle>{computer.name}</ListTitle>
                      <ListCaption>
                        {isAway(computer)
                          ? 'Can’t be reached. Shows what this device remembers.'
                          : 'Connected'}
                      </ListCaption>
                    </ListText>
                    {isChosen && <CheckIcon aria-hidden className="size-4" />}
                  </button>
                </ListItem>
              );
            })}
          </List>
        </DrawerContent>
      </Drawer>
    </>
  );
}
