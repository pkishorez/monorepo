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
import { keyOf } from '../../../logic/shared/index.ts';
import type { Instance } from '../../../logic/shared/index.ts';
import {
  groupsOf,
  instanceStateOf,
  isStale,
  toneOf,
} from '../logic/shared/index.ts';

type InstanceListProps = {
  readonly online: boolean;
  readonly instances: ReadonlyArray<Instance>;
  readonly shown: string | null;
  readonly onPick: (instance: string) => void;
};

export function InstanceList(props: InstanceListProps) {
  return groupsOf(props.instances).map((group) => (
    <ListSection key={group.computer} title={group.name} className="first:mt-1">
      <List navigable aria-label={`Todos on ${group.name}`}>
        {group.instances.map((instance) => {
          const key = keyOf(instance);
          const state = instanceStateOf(props.online, instance);
          return (
            <ListItem key={key} divider="dot">
              <button
                type="button"
                {...ROW_DATA}
                aria-current={key === props.shown ? 'page' : undefined}
                onClick={() => props.onPick(key)}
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
              </button>
            </ListItem>
          );
        })}
      </List>
    </ListSection>
  ));
}
