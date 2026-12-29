import { Effect, Schema } from 'effect';
import {
  collection,
  defineAppContract,
  mutation,
  Refused,
} from '@kestack/connect-sdk/contract';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const Todo = EntityESchema.make('Todo', 'todoId', {
  list: Schema.String,
  title: Schema.String,
  done: Schema.Boolean,
  createdAt: Schema.String,
}).build();

export const INBOX = 'inbox';

export const TodosContract = defineAppContract({
  Todos: collection({
    entity: Todo,
    mcp: 'Everything there is to do on this Computer, done or not.',
    card: ({ title, done }) => ({ title, line: done ? 'Done' : null }),
  }),
  AddTodo: mutation({
    input: {
      todoId: Schema.String.pipe(
        Schema.withDecodingDefaultKey(Effect.sync(() => crypto.randomUUID())),
      ),
      title: Schema.String,
      done: Schema.Boolean.pipe(
        Schema.withDecodingDefaultKey(Effect.succeed(false)),
      ),
      createdAt: Schema.String.pipe(
        Schema.withDecodingDefaultKey(
          Effect.sync(() => new Date().toISOString()),
        ),
      ),
    },
    changes: Todo,
    mcp: {
      does: 'change',
      description: 'Adds one thing to do. Only its title is needed.',
    },
  }),
  UpdateTodo: mutation({
    input: {
      todoId: Schema.String,
      title: Schema.optionalKey(Schema.String),
      done: Schema.optionalKey(Schema.Boolean),
    },
    changes: Todo,
    mcp: {
      does: 'change',
      description: 'Gives a todo another title, or marks it done or not done.',
    },
  }),
  DeleteTodo: mutation({
    input: { todoId: Schema.String },
    changes: Todo,
    mcp: { does: 'delete', description: 'Deletes a todo for good.' },
  }),
});

export { Refused };
export type Todo = typeof Todo.Type;
