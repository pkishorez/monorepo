import { defineAppCards } from '@kestack/connect-sdk/cards';
import { List, ListItem } from '@kestack/web-platform/ui/blocks/list';
import { CheckboxRow } from '@kestack/web-platform/ui/components/checkbox';
import { TodosContract } from './server/rpc/todos/contract/index.ts';
import { TodoTitle } from './ui/shared/index.ts';
import './styles.css';

export default defineAppCards({
  contract: TodosContract,
  cards: {
    Todos: ({ rows, change }) => (
      <List aria-label="Todos">
        {rows.map(({ todoId, title, done }) => (
          <ListItem key={todoId} divider="none">
            <CheckboxRow
              className="min-h-row px-4"
              title={<TodoTitle title={title} isDone={done} />}
              checked={done}
              onCheckedChange={(checked) =>
                change('UpdateTodo', { todoId, done: checked === true })
              }
            />
          </ListItem>
        ))}
      </List>
    ),
  },
});
