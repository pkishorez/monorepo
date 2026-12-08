import {
  Markdown,
  MarkdownEditor,
  plainTextOf,
} from '@kestack/web-platform/ui/blocks/markdown';
import { useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * MarkdownEditor beside what it writes: the Markdown it gives back, the
 * same Markdown drawn by Markdown, and the plain line a list shows.
 */

const LETTER = `# For Sam

I hope you are **well**, and that you *still* sing in the car.

- my books
- the piano

> Be kind, always.

Read [this](https://example.com) when you can.`;

export function Editor() {
  const [value, setValue] = useState(LETTER);
  const firstLine =
    plainTextOf(value)
      .split('\n')
      .find((line) => line.trim() !== '') ?? '';
  return (
    <Panel>
      <div className="grid gap-6 lg:grid-cols-2">
        <MarkdownEditor
          label="Letter"
          placeholder="Write something…"
          value={value}
          onChange={setValue}
        />
        <div className="flex min-w-0 flex-col gap-4">
          <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-caption whitespace-pre-wrap">
            {value}
          </pre>
          <Markdown breaks>{value}</Markdown>
          <p className="truncate text-caption text-muted-foreground">
            {firstLine}
          </p>
        </div>
      </div>
    </Panel>
  );
}
