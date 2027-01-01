import { ChevronsUpDownIcon, MonitorIcon, PlusIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import type { Computer } from '../../../../../../../../replica/index.ts';
import type { Connections } from '../../../../../../../shared/index.ts';
import { computerStatus } from '../../../../../shared/index.ts';

const TWO_LINES_CLASS = 'flex min-w-0 flex-1 flex-col text-left';

export function ComputerMenu({
  computer,
  computers,
  connections,
  onChoose,
  onConnect,
}: {
  readonly computer: Computer;
  readonly computers: ReadonlyArray<Computer>;
  readonly connections: Connections;
  readonly onChoose: (computerId: string) => void;
  readonly onConnect: () => void;
}) {
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            className="h-13 min-w-0 flex-1 justify-start rounded-surface px-3 [&>span]:flex-1"
            aria-label={`Computer, ${computer.name}`}
          />
        }
      >
        <MonitorIcon aria-hidden className="size-5!" />
        <span className={TWO_LINES_CLASS}>
          <span className="truncate text-control font-medium">
            {computer.name}
          </span>
          <span className="text-caption text-muted-foreground">Runs here</span>
        </span>
        <ChevronsUpDownIcon aria-hidden className="text-muted-foreground" />
      </MenuTrigger>
      <MenuContent align="start" side="top" className="min-w-72">
        <MenuRadioGroup value={computer.computerId} onValueChange={onChoose}>
          {computers.map((one) => (
            <MenuRadioItem key={one.computerId} value={one.computerId}>
              <MonitorIcon aria-hidden />
              <span className={TWO_LINES_CLASS}>
                <span className="truncate">{one.name}</span>
                <span className="text-caption text-muted-foreground">
                  {computerStatus(connections, one).line}
                </span>
              </span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuItem onClick={onConnect}>
          <PlusIcon aria-hidden /> Connect another Computer
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
