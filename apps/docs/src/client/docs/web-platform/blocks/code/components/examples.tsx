import { Code, Diff } from '@kestack/web-platform/ui/blocks/code';
import { Button } from '@kestack/web-platform/ui/components/button';
import { useRef, useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Code in a few languages; code arriving a few characters at a time;
 * and a diff made from two texts, and one read from a patch.
 */

const SOURCES = [
  {
    language: 'tsx',
    code: `export function Greeting({ name }: { name: string }) {
  // Said once, on arrival.
  return <p className="text-body">Hello, {name}!</p>;
}`,
  },
  {
    language: 'python',
    code: `def mean(values: list[float]) -> float:
    """The average, or 0 for nothing."""
    return sum(values) / len(values) if values else 0.0`,
  },
  {
    language: 'bash',
    code: `# Start a second Computer beside the first
pnpm dev:real laptop --port 4100 && echo "ready"`,
  },
];

export function Languages() {
  return (
    <Panel>
      <div className="flex flex-col gap-4">
        {SOURCES.map((source) => (
          <Code key={source.language} language={source.language}>
            {source.code}
          </Code>
        ))}
      </div>
    </Panel>
  );
}

const STREAMED = SOURCES[0]!.code;

export function Streaming() {
  const [shown, setShown] = useState(STREAMED.length);
  const streaming = shown < STREAMED.length;
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  // Started by the press, and stopped once it has shown it all.
  const stream = () => {
    if (timer.current !== null) clearInterval(timer.current);
    setShown(0);
    timer.current = setInterval(() => {
      setShown((at) => {
        if (at + 4 < STREAMED.length) return at + 4;
        if (timer.current !== null) clearInterval(timer.current);
        timer.current = null;
        return STREAMED.length;
      });
    }, 40);
  };
  return (
    <Panel>
      <div className="flex flex-col items-start gap-3">
        <Code language="tsx" streaming={streaming} className="w-full">
          {STREAMED.slice(0, shown)}
        </Code>
        <Button variant="secondary" size="sm" onClick={stream}>
          Stream
        </Button>
      </div>
    </Panel>
  );
}

const BEFORE = `import { createTheme } from './theme';

export const Theme = createTheme({
  defaultTheme: 'dark',
});

export const name = 'docs';
`;

const AFTER = `import { createTheme } from './theme';

export const Theme = createTheme({
  defaultTheme: 'light',
  cookie: 'docs-theme',
});

export const name = 'docs';
`;

const PATCH = `--- a/src/mean.rs
+++ b/src/mean.rs
@@ -1,4 +1,4 @@
-fn mean(values: &[f64]) -> f64 {
+pub fn mean(values: &[f64]) -> f64 {
     if values.is_empty() {
         return 0.0;
     }
@@ -12,3 +12,4 @@ mod tests {
     fn empty() {
         assert_eq!(mean(&[]), 0.0);
+        assert_eq!(mean(&[2.0]), 2.0);
     }`;

export function Diffs() {
  return (
    <Panel>
      <div className="flex flex-col gap-4">
        <Diff before={BEFORE} after={AFTER} language="src/theme.ts" />
        <Diff patch={PATCH} language="rs" />
      </div>
    </Panel>
  );
}
