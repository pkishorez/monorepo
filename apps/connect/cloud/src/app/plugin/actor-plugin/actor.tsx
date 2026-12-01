import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginLinks } from '@kestack/connect/plugin';
import { Bot, BotView } from '@kestack/connect-plugin-bot/ui';
import { Todos, TodosView } from '@kestack/connect-plugin-todos/ui';
import { Video, VideoView } from '@kestack/connect-plugin-video/ui';
import { readSaved } from '../../logic/shared/index.ts';
import { pluginLinksLayer } from './capabilities/plugin-links/real/index.ts';
import {
  accountKey,
  initialFor,
  opens,
  PluginShape,
  updates,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Plugin = PluginShape.build({
  init: ({ plugin }) => ({ model: { plugin } }),
  on: updates,
  data: { saved: readSaved },
  provides: { capabilities: [PluginLinks], layer: pluginLinksLayer },
  children: {
    todos: Actor.child(Todos, {
      while: (data) => opens(data, 'todos'),
      key: accountKey,
      props: ({ props }) => ({ pick: props.pick }),
      emits: {
        Upped: () => ({ _tag: 'Upped' }),
        StatusOpened: ({ computer, instance }) => ({
          _tag: 'StatusOpened',
          computer,
          instance,
        }),
      },
    }),
    bot: Actor.child(Bot, {
      while: (data) => opens(data, 'bot'),
      key: accountKey,
      props: (data) => ({ initial: initialFor(data) }),
      emits: {
        Upped: () => ({ _tag: 'Upped' }),
        SettingsOpened: () => ({ _tag: 'SettingsOpened' }),
      },
    }),
    video: Actor.child(Video, {
      while: (data) => opens(data, 'video'),
      key: accountKey,
      props: ({ props }) => ({ pick: props.pick }),
      emits: {
        Upped: () => ({ _tag: 'Upped' }),
        StatusOpened: ({ computer, instance }) => ({
          _tag: 'StatusOpened',
          computer,
          instance,
        }),
      },
    }),
  },
});

export const PluginView = View.make(Plugin, (self) => (
  <Body
    {...self}
    ui={
      self.children.todos ? (
        <TodosView instance={self.children.todos} />
      ) : self.children.bot ? (
        <BotView instance={self.children.bot} />
      ) : self.children.video ? (
        <VideoView instance={self.children.video} />
      ) : null
    }
  />
));
