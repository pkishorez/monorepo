import type { MouseEvent } from 'react';
import { Router } from '@kestack/kabuki/routing';
import { type FlatInstance, keyOf } from '@kestack/connect/plugin/ui';
import {
  List,
  ListCaption,
  ListDot,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import {
  groupsOf,
  instanceRouteOf,
  instanceStateOf,
  isStale,
  toneOf,
} from '../logic/shared/index.ts';

type InstanceListProps = {
  readonly online: boolean;
  readonly instances: ReadonlyArray<FlatInstance>;
  readonly open: string | null;
  readonly replaces: boolean;
  readonly onPick: (computer: string, name: string) => void;
};

const plainClick = (event: MouseEvent) =>
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

export function InstanceList(props: InstanceListProps) {
  return groupsOf(props.instances).map((group) => (
    <ListSection key={group.computer} title={group.name} className="first:mt-1">
      <List navigable aria-label={`Todos on ${group.name}`}>
        {group.instances.map((instance) => {
          const key = keyOf(instance);
          const state = instanceStateOf(props.online, instance);
          const current = key === props.open;
          return (
            <ListItem key={key} divider="dot">
              <Router.Link
                to={instanceRouteOf(instance)}
                aria-current={current ? 'page' : undefined}
                onClick={(event) => {
                  if (!props.replaces || !plainClick(event)) return;
                  event.preventDefault();
                  if (!current) props.onPick(instance.computer, instance.name);
                }}
                {...ROW_DATA}
                className={rowClass({ lines: 1 })}
              >
                <ListDot
                  tone={toneOf(instance)}
                  stale={isStale(props.online, instance)}
                />
                <ListText>
                  <ListTitle>{instance.name}</ListTitle>
                </ListText>
                {state !== null && (
                  <span className="flex shrink-0">
                    <ListCaption>{state}</ListCaption>
                  </span>
                )}
              </Router.Link>
            </ListItem>
          );
        })}
      </List>
    </ListSection>
  ));
}
