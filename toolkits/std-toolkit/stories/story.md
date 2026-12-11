# std-toolkit

Define your data's shape once, change it whenever you like, store it on any database, and read it back as if it had always looked that way.

Your app's data has to be saved somewhere and change shape as the app grows. Usually that is two jobs written by hand: a data layer tied to one database, and scripts that upgrade old rows.

With std-toolkit you describe each kind of thing once, and every part works from that description:

```ts
const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
}).build();
```

You save it as an [entity](std-toolkit/entities): many tasks found by key, or one settings record. When the shape needs to change, you [evolve it](std-toolkit/evolving-schema) by adding a version, and rows saved under the old one keep reading: [a change the deploy check calls safe keeps every saved task readable](std-toolkit/a-safe-shape-change-keeps-every-saved-task-readable).

All your entities share one table, and an [adapter](std-toolkit/adapters) puts it on DynamoDB, SQLite, IndexedDB, or memory, so changing databases changes one line.
