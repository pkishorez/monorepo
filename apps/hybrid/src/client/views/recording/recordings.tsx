import { CheckIcon, Trash2Icon } from 'lucide-react';
import { memo } from 'react';
import { Button, Pressable } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@kestack/web-platform/ui/components/drawer';
import type { SavedNote } from '@kestack/plugin-voice';
import type { Action } from '../../../pages/index.ts';
import { Section } from '../shared/index.ts';
import { clock } from './clock.ts';

export const Recordings = memo(function Recordings({
  recordings,
  shown,
  busy,
  open,
  act,
}: {
  recordings: readonly SavedNote[];
  shown: string | null;
  busy: boolean;
  open: (id: string) => void;
  act: (action: typeof Action.Type) => void;
}) {
  return (
    <Section title="On this device">
      {recordings.map((item) => (
        <Pressable
          key={item.id}
          haptic="light"
          onClick={() => {
            if (!busy) open(item.id);
          }}
          className="flex min-h-12 w-full items-center gap-2 border-b border-foreground/10 text-sm"
        >
          <CheckIcon
            size={16}
            className={item.id === shown ? '' : 'invisible'}
          />
          {new Date(item.created).toLocaleString()}
          <span className="ml-auto tabular-nums">{clock(item.ms)}</span>
        </Pressable>
      ))}
      {shown && (
        <Drawer>
          <DrawerTrigger render={<Button variant="ghost" />}>
            <Trash2Icon />
            Delete selected recording
          </DrawerTrigger>
          <DrawerContent>
            <DrawerTitle>Delete recording?</DrawerTitle>
            <DrawerDescription>
              The audio, drawings, markers and transcript will be removed from
              this device.
            </DrawerDescription>
            <DrawerActions>
              <DrawerClose render={<Button variant="secondary" />}>
                Cancel
              </DrawerClose>
              <DrawerClose
                render={<Button />}
                onClick={() => act({ type: 'remove', id: shown })}
              >
                Delete
              </DrawerClose>
            </DrawerActions>
          </DrawerContent>
        </Drawer>
      )}
    </Section>
  );
});
