import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { keyOf } from '@kestack/connect/plugin/ui';
import {
  Nested,
  NestedGroup,
  NestedItem,
  NestedNote,
} from '@kestack/web-platform/ui/blocks/app-shell';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  groupsOf,
  instanceRouteOf,
  instanceStateOf,
  isStale,
  listedOf,
  onlineOf,
  openKeyOf,
  toneOf,
  type TodosShape,
} from '../logic/shared/index.ts';

type NestedBodyProps = ViewPropsOf<typeof TodosShape>;

export function NestedBody(self: NestedBodyProps) {
  const listed = listedOf(self);
  const online = onlineOf(self);
  const open = openKeyOf(self);
  return (
    <Nested title="Todos" loading={listed === null}>
      {listed !== null && listed.length === 0 && (
        <NestedNote>
          No Computer runs Todos. Add it to one of your Computers, then come
          back.
        </NestedNote>
      )}
      {listed !== null &&
        groupsOf(listed).map((group) => (
          <NestedGroup key={group.computer} title={group.name}>
            {group.instances.map((instance) => {
              const key = keyOf(instance);
              const state = instanceStateOf(online, instance);
              return (
                <NestedItem
                  key={key}
                  link={<Router.Link to={instanceRouteOf(instance)} />}
                  current={key === open}
                  start={
                    <StatusDot
                      tone={toneOf(instance)}
                      stale={isStale(online, instance)}
                    />
                  }
                  end={state}
                >
                  {instance.name}
                </NestedItem>
              );
            })}
          </NestedGroup>
        ))}
    </Nested>
  );
}
