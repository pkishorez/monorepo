import type { Run, Started } from '@kestack/workbench/scenario';
import type { Page } from 'playwright-core';
import {
  addTodos,
  answerWith,
  ask,
  see,
  setUpClaude,
  toUse,
} from '../shared/index.ts';
import { cardOf, MILK } from './places.ts';

export const chatAboutMilk = async (
  run: Run,
  page: Page,
  computer: Started,
) => {
  await addTodos(page);
  await setUpClaude(run, page, computer);
  await ask(page, toUse('add_todo', { todoId: 'milk', title: MILK }));
  await answerWith(page, toUse('show_todos', { todoIds: ['milk'] }));
  await see(cardOf(page, MILK));
};
