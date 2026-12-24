import type { ReactNode } from 'react';
import { SquareArrowOutUpRightIcon } from 'lucide-react';
import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import { MenuItem } from '@kestack/web-platform/ui/components/menu';
import { computersSeen } from '../../../../../shared/index.ts';
import type { Known } from '../../../../../shared/index.ts';
import { runningOn, yourApps } from '../../../shared/index.ts';
import type { Place } from '../../../shared/index.ts';
import { AppGlyph } from '../../../view/shared/index.ts';

const whereLine = (known: Known, app: string) => {
  const [first, ...others] = runningOn(known, app);
  if (first === undefined) return 'Not on a Computer yet';
  return others.length === 0
    ? `On ${first.name}`
    : `On ${others.length + 1} of ${computersSeen(known).length} Computers`;
};

export function AppRows({
  known,
  at,
  end,
  onGo,
  onOpen,
}: {
  readonly known: Known;
  readonly at: Place;
  readonly end: ReactNode;
  readonly onGo: (app: string) => void;
  readonly onOpen: (app: string) => void;
}) {
  return (
    <List navigable aria-label="Apps">
      {yourApps(known).map(({ id, name, icon }) => (
        <ListItem key={id} divider="glyph">
          <ContextMenu
            label={name}
            items={
              <MenuItem onClick={() => onGo(id)}>
                <SquareArrowOutUpRightIcon aria-hidden /> Go to its tab
              </MenuItem>
            }
          >
            <button
              {...ROW_DATA}
              type="button"
              className={rowClass({ lines: 2 })}
              aria-current={
                at._tag === 'App' && at.app === id ? 'page' : undefined
              }
              onClick={() => onOpen(id)}
            >
              <AppGlyph icon={icon} />
              <ListText>
                <ListTitle>{name}</ListTitle>
                <ListCaption>{whereLine(known, id)}</ListCaption>
              </ListText>
              <ListChevron />
            </button>
          </ContextMenu>
        </ListItem>
      ))}
      {end}
    </List>
  );
}
