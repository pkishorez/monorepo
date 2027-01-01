import { useState } from 'react';
import { List, ListOption } from '@kestack/web-platform/ui/blocks/list';
import { TitleDrawer } from '@kestack/web-platform/ui/blocks/title-drawer';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Computer } from '../../../../../../replica/index.ts';
import { awayLine } from '../../../../../shared/index.ts';
import type { Connections } from '../../../../../shared/index.ts';
import { about, computerStatus } from '../../../shared/index.ts';
import { SavingMark } from '../../../view/shared/index.ts';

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
              <List aria-label="Computer" navigable>
                {computers.map((one) => (
                  <ListOption
                    key={one.computerId}
                    title={one.name}
                    caption={computerStatus(connections, one).line}
                    chosen={one.computerId === computer.computerId}
                    onChoose={() => {
                      if (one.computerId !== computer.computerId)
                        onChoose(one.computerId);
                      setOpen(false);
                    }}
                  />
                ))}
              </List>
              {computers.length > 1 && (
                <div className="mt-4 flex items-center gap-3">
                  <Button
                    variant="secondary"
                    disabled={isPrimary}
                    onClick={onMakePrimary}
                  >
                    {isPrimary
                      ? `Always opens on ${computer.name}`
                      : `Always open on ${computer.name}`}
                  </Button>
                  <SavingMark
                    about={about.computer(computer.computerId)}
                    name={computer.name}
                  />
                </div>
              )}
            </>
          ),
        },
      ]}
    />
  );
}
