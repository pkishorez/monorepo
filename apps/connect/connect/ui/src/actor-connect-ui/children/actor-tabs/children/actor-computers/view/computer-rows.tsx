import {
  List,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import type { Computer } from '../../../../../../replica/index.ts';
import type { Connections } from '../../../../../shared/index.ts';
import { computerProblem } from '../../../shared/index.ts';

export function ComputerRows({
  computers,
  connections,
  onOpen,
}: {
  readonly computers: ReadonlyArray<Computer>;
  readonly connections: Connections;
  readonly onOpen: (computerId: string) => void;
}) {
  return (
    <List navigable aria-label="Computers">
      {computers.map((computer) => (
        <ListItem key={computer.computerId}>
          <button
            {...ROW_DATA}
            type="button"
            className={rowClass({})}
            onClick={() => onOpen(computer.computerId)}
          >
            <ListText>
              <ListTitle>{computer.name}</ListTitle>
            </ListText>
            <span className="shrink-0 text-caption text-muted-foreground">
              {computerProblem(connections, computer) ??
                (computer.apps.length === 0 && 'No Apps yet')}
            </span>
          </button>
        </ListItem>
      ))}
    </List>
  );
}
