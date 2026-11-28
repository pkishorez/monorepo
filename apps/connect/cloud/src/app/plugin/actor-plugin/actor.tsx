import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginLinks } from '@kestack/connect/plugin';
import { Bot, BotView } from '@kestack/connect-plugin-bot/ui';
import { Todos, TodosView } from '@kestack/connect-plugin-todos/ui';
import { pluginLinksLayer } from './capabilities/plugin-links/real/index.ts';
import { init, opens, PluginShape, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Plugin = PluginShape.build({
  init,
  on: updates,
  workers,
  provides: { capabilities: [PluginLinks], layer: pluginLinksLayer },
  children: {
    todos: Actor.child(Todos, { while: (data) => opens(data, 'todos') }),
    bot: Actor.child(Bot, { while: (data) => opens(data, 'bot') }),
  },
});

export const PluginView = View.make(Plugin, (self) => (
  <Body
    {...self}
    ui={
      <>
        {self.children.todos ? (
          <TodosView instance={self.children.todos} />
        ) : null}
        {self.children.bot ? <BotView instance={self.children.bot} /> : null}
      </>
    }
  />
));
