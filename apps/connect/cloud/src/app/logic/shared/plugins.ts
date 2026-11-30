import { BotPlugin } from '@kestack/connect-plugin-bot/api';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';

export const BUILT_IN: ReadonlyArray<{
  readonly name: string;
  readonly about: string;
}> = [TodosPlugin, BotPlugin].map(({ name, about }) => ({ name, about }));
