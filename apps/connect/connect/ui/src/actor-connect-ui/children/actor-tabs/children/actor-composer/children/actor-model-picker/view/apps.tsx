import { useEffect } from 'react';
import type { RefObject } from 'react';
import { ChevronLeftIcon } from 'lucide-react';
import { motion } from 'motion/react';
import {
  GestureProvider,
  GestureZone,
  useBackSwipe,
} from '@kestack/use-gesture';
import {
  List,
  ListChevron,
  ListItem,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import { feedback } from '@kestack/web-platform/ui/foundations';
import type { YourApp } from '../../../../../shared/index.ts';
import { AppGlyph } from '../../../../../view/shared/index.ts';

export function AppsRow({
  row,
  line,
  onOpen,
}: {
  readonly row: RefObject<HTMLButtonElement | null>;
  readonly line: string;
  readonly onOpen: () => void;
}) {
  return (
    <List aria-label="Apps of this chat" className="shrink-0">
      <ListItem divider="none">
        <button
          type="button"
          {...ROW_DATA}
          ref={row}
          aria-label={`Apps, ${line}`}
          className={rowClass()}
          onClick={() => {
            feedback('change');
            onOpen();
          }}
        >
          <span className="flex-1 text-control">Apps</span>
          <span className="text-control text-muted-foreground tabular-nums">
            {line}
          </span>
          <ListChevron />
        </button>
      </ListItem>
    </List>
  );
}

interface Choosing {
  readonly row: RefObject<HTMLButtonElement | null>;
  readonly apps: ReadonlyArray<YourApp>;
  readonly without: ReadonlyArray<string>;
  readonly onSwitch: (app: string, isOn: boolean) => void;
  readonly onBack: () => void;
}

export function AppsPage(choosing: Choosing) {
  return (
    <GestureProvider>
      <GestureZone
        data-zone-gesture="auto"
        className="absolute inset-x-5 inset-y-0"
      >
        <Switches {...choosing} />
      </GestureZone>
    </GestureProvider>
  );
}

function Switches({ row, apps, without, onSwitch, onBack }: Choosing) {
  const { x } = useBackSwipe({ onBack, onPass: () => feedback('pass') });
  useEffect(() => () => row.current?.focus(), [row]);
  return (
    <motion.div
      style={{ x }}
      className="flex h-full flex-col gap-2 transition-[translate,opacity] duration-200 ease-out motion-safe:starting:translate-x-8 starting:opacity-0"
    >
      <div className="flex shrink-0 items-center gap-1">
        <Button
          autoFocus
          variant="ghost"
          size="icon"
          flush="start"
          aria-label="Back to the model"
          onClick={onBack}
        >
          <ChevronLeftIcon aria-hidden />
        </Button>
        <p aria-hidden className="text-lede">
          Apps
        </p>
      </div>
      <div className="-mx-5 min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
        <p className="pb-2 text-label font-normal text-pretty text-muted-foreground">
          What the Assistant may use in this chat.
        </p>
        <List aria-label="Apps">
          {apps.map(({ id, name, icon }) => (
            <ListItem key={id} divider="none">
              <SwitchRow
                className="rounded-control px-(--gutter)"
                title={
                  <span className="flex min-w-0 items-center gap-3">
                    <AppGlyph icon={icon} />
                    <span className="truncate">{name}</span>
                  </span>
                }
                checked={!without.includes(id)}
                onCheckedChange={(isOn) => onSwitch(id, isOn === true)}
              />
            </ListItem>
          ))}
        </List>
      </div>
    </motion.div>
  );
}
