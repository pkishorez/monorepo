import { useState } from 'react';
import { TitleDrawer } from '@kestack/web-platform/ui/blocks/title-drawer';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import type { Computer } from '../../../../../../replica/index.ts';
import { awayLine } from '../../../../../shared/index.ts';
import type { Connections } from '../../../../../shared/index.ts';
import { computerStatus } from '../../../shared/index.ts';

export function ComputerSwitcher({
  computer,
  computers,
  connections,
  isPrimary,
  onChoose,
  onMakePrimary,
}: {
  readonly computer: Computer;
  readonly computers: ReadonlyArray<Computer>;
  readonly connections: Connections;
  readonly isPrimary: boolean;
  readonly onChoose: (computerId: string) => void;
  readonly onMakePrimary: () => void;
}) {
  const [isOpen, setOpen] = useState(false);
  const away = awayLine(connections, computer);
  return (
    <TitleDrawer
      title="Assistant"
      label={`Assistant, on ${computer.name}`}
      tone={
        away === null ? 'ready' : computerStatus(connections, computer).tone
      }
      line={away ?? computer.name}
      open={isOpen}
      onOpenChange={setOpen}
      sections={[
        {
          name: 'Computer',
          content: (
            <>
              <p className="pt-2 pb-3 text-body text-pretty text-muted-foreground">
                Each Computer keeps its own chats, and what is scheduled there.
              </p>
              <RadioGroup
                aria-label="Computer"
                className="gap-0 pointer-fine:gap-0"
                value={computer.computerId}
                onValueChange={(picked) => {
                  onChoose(`${picked}`);
                  setOpen(false);
                }}
              >
                {computers.map((one) => (
                  <label
                    key={one.computerId}
                    className="flex min-h-14 cursor-pointer items-center gap-3 text-control select-none"
                  >
                    <Radio value={one.computerId} />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{one.name}</span>
                      <span className="truncate text-caption text-muted-foreground">
                        {computerStatus(connections, one).line}
                      </span>
                    </span>
                  </label>
                ))}
              </RadioGroup>
              {computers.length > 1 && (
                <div className="flex flex-col items-start gap-2 pt-4">
                  <Button
                    variant="secondary"
                    disabled={isPrimary}
                    onClick={onMakePrimary}
                  >
                    {isPrimary
                      ? `Always opens on ${computer.name}`
                      : `Always open on ${computer.name}`}
                  </Button>
                </div>
              )}
            </>
          ),
        },
      ]}
    />
  );
}
