import { describe, expect, it } from 'vitest';
import { TodosPlugin } from '../plugin.ts';

describe('the todos Plugin definition', () => {
  it('offers five MCP tools, each saying whether it changes anything', () => {
    expect(
      TodosPlugin.tools.map(({ name, changes }) => [name, changes]),
    ).toEqual([
      ['list_todos', false],
      ['add_todo', true],
      ['set_done', true],
      ['remove_todo', true],
      ['clear_done', true],
    ]);
  });

  it('declares its one table', () => {
    expect(TodosPlugin.tables.map((table) => table.meta.logicalName)).toEqual([
      'todos',
    ]);
  });
});
