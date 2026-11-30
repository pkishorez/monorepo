import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { StatusPage } from '../logic/shared/index.ts';
import { Status, StatusView } from './actor-status/index.ts';

export const StatusPageLive = StatusPage.build({
  children: {
    status: Actor.child(Status, {
      key: ({ props }) =>
        `${props.params.id}/${props.params.plugin}/${props.params.instance}`,
      input: ({ props }) => ({
        computer: props.params.id,
        plugin: props.params.plugin,
        instance: props.params.instance,
      }),
    }),
  },
});

export const StatusPageView = View.make(StatusPageLive, ({ children }) => (
  <StatusView instance={children.status} />
));
