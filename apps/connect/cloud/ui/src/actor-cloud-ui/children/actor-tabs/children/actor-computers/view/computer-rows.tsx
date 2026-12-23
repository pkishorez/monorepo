import { PlayIcon, SquareIcon } from 'lucide-react';
import {
  List,
  ListCaption,
  ListChevron,
  ListDot,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import { MenuItem } from '@kestack/web-platform/ui/components/menu';
import { computersSeen } from '../../../../../shared/index.ts';
import type { Connections, Known } from '../../../../../shared/index.ts';
import { computerLine, computerTone } from '../../../shared/index.ts';
import type { Place } from '../../../shared/index.ts';

const counted = (count: number) =>
  count === 0 ? 'No Apps' : count === 1 ? '1 App' : `${count} Apps`;

export function ComputerRows({
  known,
  connections,
  at,
  onChange,
  onOpen,
}: {
  readonly known: Known;
  readonly connections: Connections;
  readonly at: Place;
  readonly onChange: (computerId: string, to: 'Running' | 'Stopped') => void;
  readonly onOpen: (computerId: string) => void;
}) {
  return (
    <List navigable aria-label="Computers">
      {computersSeen(known).map((computer) => {
        const { computerId, name, status, apps } = computer;
        const line = computerLine(known, connections, computer);
        const isOpen = at._tag === 'Computer' && at.computerId === computerId;
        return (
          <ListItem key={computerId} divider="dot">
            <ContextMenu
              label={name}
              items={
                status._tag === 'Stopped' ? (
                  <MenuItem onClick={() => onChange(computerId, 'Running')}>
                    <PlayIcon aria-hidden /> Start this Computer
                  </MenuItem>
                ) : (
                  <MenuItem onClick={() => onChange(computerId, 'Stopped')}>
                    <SquareIcon aria-hidden /> Stop this Computer
                  </MenuItem>
                )
              }
            >
              <button
                {...ROW_DATA}
                type="button"
                className={rowClass({ lines: 2 })}
                aria-current={isOpen ? 'page' : undefined}
                onClick={() => onOpen(computerId)}
              >
                <ListDot tone={computerTone(known, connections, computer)} />
                <ListText>
                  <ListTitle>{name}</ListTitle>
                  <ListCaption>
                    {line === 'Online'
                      ? `Online · ${counted(apps.filter(({ state }) => state === 'Running').length)}`
                      : line}
                  </ListCaption>
                </ListText>
                <ListChevron />
              </button>
            </ContextMenu>
          </ListItem>
        );
      })}
    </List>
  );
}
