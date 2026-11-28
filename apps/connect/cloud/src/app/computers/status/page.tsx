import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { StatusPage } from '../../logic/shared/index.ts';
import { Status, StatusView } from './actor-status/index.ts';

export const StatusPageLive = StatusPage.build({
  children: {
    status: Actor.child(Status, {
      each: ({ props }) => [`${props.params.id}/${props.params.name}`],
      input: ({ props }) => ({
        computer: props.params.id,
        plugin: props.params.name,
      }),
    }),
  },
});

export const StatusPageView = View.make(StatusPageLive, ({ children }) => (
  <>
    {children.status.map((status) => (
      <StatusView key={status.key} instance={status} />
    ))}
  </>
));
