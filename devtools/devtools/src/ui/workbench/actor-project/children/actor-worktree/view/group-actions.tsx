import { EllipsisIcon, PlayIcon, SquareIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { groupState } from '../shared/index.js';
import type { AppCard, GroupState } from '../shared/index.js';
import type { WorktreeShape } from '../shape.js';
import { IconAction } from './shared/index.js';

interface Actions {
  readonly name: string;
  readonly state: GroupState;
  readonly onStart: () => void;
  readonly onStop: () => void;
  readonly onRebuild: () => void;
}

const VERB = {
  None: 'Start all',
  Some: 'Start the rest',
  All: 'Stop all',
} as const;

export function GroupButton({
  name,
  state,
  onStart,
  onStop,
  isMain = false,
}: Actions & { readonly isMain?: boolean }) {
  const verb = VERB[state];
  const press = state === 'All' ? onStop : onStart;
  return isMain ? (
    <Button variant={state === 'All' ? 'secondary' : 'primary'} onClick={press}>
      {verb}
    </Button>
  ) : (
    <IconAction
      label={`${verb} of ${name}`}
      Icon={state === 'All' ? SquareIcon : PlayIcon}
      onPress={press}
    />
  );
}

export function GroupMenu({ name, state, onStop, onRebuild }: Actions) {
  if (state === 'All') return null;
  return (
    <Menu
      onAction={(action: string) =>
        action === 'stop' ? onStop() : onRebuild()
      }
    >
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`More for ${name}`}
            className="text-muted-foreground"
          />
        }
      >
        <EllipsisIcon aria-hidden />
      </MenuTrigger>
      <MenuContent>
        <MenuItem value="rebuild">
          {state === 'None'
            ? 'Build and start all'
            : 'Build and start the rest'}
        </MenuItem>
        {state === 'Some' && <MenuItem value="stop">Stop all</MenuItem>}
      </MenuContent>
    </Menu>
  );
}

export function GroupHeader({
  name,
  cards,
  send,
}: {
  readonly name: string;
  readonly cards: ReadonlyArray<AppCard>;
  readonly send: ViewPropsOf<typeof WorktreeShape>['send'];
}) {
  const what = { _tag: 'Group', group: name } as const;
  const actions = {
    name,
    state: groupState(cards),
    onStart: () => send({ _tag: 'Started', what }),
    onStop: () => send({ _tag: 'Stopped', what }),
    onRebuild: () => send({ _tag: 'Rebuilt', what }),
  };
  return (
    <div className="-me-2 flex min-h-row items-center gap-1 pe-1">
      <h2 className="flex-1 text-caption font-medium text-muted-foreground">
        {name}
      </h2>
      <GroupMenu {...actions} />
      <GroupButton {...actions} />
    </div>
  );
}
