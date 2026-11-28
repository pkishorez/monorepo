import { BotPlugin } from '@kestack/connect-plugin-bot/contract';
import { TodosPlugin } from '@kestack/connect-plugin-todos/contract';

export const BUILT_IN: ReadonlyArray<{
  readonly name: string;
  readonly about: string;
}> = [TodosPlugin, BotPlugin].map(({ name, about }) => ({ name, about }));
