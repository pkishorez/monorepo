import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { init, NewChatShape, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';

export const NewChat = NewChatShape.build({
  init,
  on: updates,
  workers,
  data: { instances: PluginUi.readInstances(BotPlugin) },
});

export const NewChatView = View.make(NewChat, (self) => <Body {...self} />);
