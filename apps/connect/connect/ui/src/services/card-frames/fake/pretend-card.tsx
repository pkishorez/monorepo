import { useState } from 'react';
import type { McpSchema } from 'effect/ai';
import type { ShownCards } from '@kestack/connect-contracts/cards';
import { List, ListItem } from '@kestack/web-platform/ui/blocks/list';
import { CheckboxRow } from '@kestack/web-platform/ui/components/checkbox';

interface PretendTodo {
  readonly todoId: string;
  readonly title: string;
  readonly done: boolean;
}

const rowsIn = (answer: unknown) =>
  ((answer as ShownCards | undefined)?.rows ??
    []) as ReadonlyArray<PretendTodo>;

export function PretendCard({
  shown,
  tool,
  call,
}: {
  readonly shown: ShownCards;
  readonly tool: string;
  readonly call: (
    tool: string,
    args: Readonly<Record<string, unknown>>,
  ) => Promise<McpSchema.CallToolResult>;
}) {
  const [rows, setRows] = useState(() => rowsIn(shown));
  const [problem, setProblem] = useState<string | null>(null);
  const tick = async (todoId: string, done: boolean) => {
    try {
      const { isError } = await call(`${shown.app}_update_todo`, {
        todoId,
        done,
      });
      setProblem(isError === true ? 'The App did not do it' : null);
      const now = await call(tool, { todoIds: rows.map((row) => row.todoId) });
      setRows(rowsIn(now.structuredContent));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <>
      <List
        aria-label="Todos"
        className="mx-0 @3xl/page:mx-0 @3xl/page:[--gutter:1rem]"
      >
        {rows.map(({ todoId, title, done }) => (
          <ListItem key={todoId} divider="none">
            <CheckboxRow
              className="min-h-row px-4"
              title={title}
              caption={done ? 'Done' : undefined}
              checked={done}
              onCheckedChange={(checked) => tick(todoId, checked === true)}
            />
          </ListItem>
        ))}
      </List>
      {problem !== null && (
        <p role="alert" className="px-4 pb-3 text-label text-destructive">
          {problem}
        </p>
      )}
    </>
  );
}
