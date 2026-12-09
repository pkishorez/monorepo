import {
  Code,
  countOf,
  Diff,
  diffLines,
  hunksOf,
  languageOf,
  parsePatch,
} from '@kestack/web-platform/ui/blocks/code';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { ReactNode } from 'react';
import { useRef, useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Code in each language a reader is likely to meet, picked one at a
 * time; one source named each way a language can be named; with and
 * without its copy button, and a line too long for the box; code and a
 * patch arriving a few characters at a time; and diffs made from two
 * texts, read from a patch, of nothing, and counted as data.
 */

/** A titled box: what is drawn, then a line on what to notice. */
function Card({
  title,
  about,
  children,
}: {
  readonly title: ReactNode;
  readonly about: string;
  readonly children: ReactNode;
}) {
  return (
    <article className="flex min-w-0 flex-col gap-2">
      <div className="space-y-0.5">
        <h4 className="text-label">{title}</h4>
        <p className="text-caption text-muted-foreground">{about}</p>
      </div>
      {children}
    </article>
  );
}

const SOURCES: ReadonlyArray<{
  readonly language: string;
  readonly code: string;
}> = [
  {
    language: 'TypeScript',
    code: `type Theme = 'light' | 'dark';

/** The theme a cookie names, or dark. */
export const themeOf = (cookie?: string): Theme =>
  cookie === 'light' ? 'light' : 'dark';`,
  },
  {
    language: 'TSX',
    code: `export function Greeting({ name }: { name: string }) {
  // Said once, on arrival.
  return <p className="text-body">Hello, {name}!</p>;
}`,
  },
  {
    language: 'JavaScript',
    code: `const total = (items) =>
  items.reduce((sum, { price }) => sum + price, 0);

console.log(total([{ price: 4 }, { price: 2.5 }]));`,
  },
  {
    language: 'Python',
    code: `def mean(values: list[float]) -> float:
    """The average, or 0 for nothing."""
    return sum(values) / len(values) if values else 0.0`,
  },
  {
    language: 'Rust',
    code: `pub fn mean(values: &[f64]) -> f64 {
    if values.is_empty() {
        return 0.0;
    }
    values.iter().sum::<f64>() / values.len() as f64
}`,
  },
  {
    language: 'Go',
    code: `package main

import "fmt"

func main() {
	for i := 0; i < 3; i++ {
		fmt.Println("tick", i)
	}
}`,
  },
  {
    language: 'Swift',
    code: `struct Point {
    var x = 0.0, y = 0.0
}

let origin = Point()
print("At \\(origin.x), \\(origin.y)")`,
  },
  {
    language: 'Kotlin',
    code: `data class User(val name: String, val age: Int)

fun main() {
    val ada = User("Ada", 36)
    println("\${ada.name} is \${ada.age}")
}`,
  },
  {
    language: 'Java',
    code: `public class Hello {
    public static void main(String[] args) {
        System.out.println("Hello, world");
    }
}`,
  },
  {
    language: 'C++',
    code: `#include <iostream>

int main() {
    std::cout << "Hello, world" << std::endl;
    return 0;
}`,
  },
  {
    language: 'Ruby',
    code: `class Greeter
  def initialize(name)
    @name = name
  end

  def greet
    puts "Hello, #{@name}!"
  end
end`,
  },
  {
    language: 'Shell',
    code: `# Start a second Computer beside the first
pnpm dev:real laptop --port 4100 && echo "ready"`,
  },
  {
    language: 'JSON',
    code: `{
  "name": "docs",
  "private": true,
  "scripts": { "dev": "vite", "test": "vitest run" }
}`,
  },
  {
    language: 'YAML',
    code: `services:
  web:
    image: nginx:1.27
    ports:
      - "8080:80"   # host:container`,
  },
  {
    language: 'TOML',
    code: `[package]
name = "mean"
version = "0.1.0"
edition = "2021"`,
  },
  {
    language: 'CSS',
    code: `.card {
  padding: 1rem;
  border-radius: 0.5rem;
  color: light-dark(#111, #eee);
}`,
  },
  {
    language: 'HTML',
    code: `<!doctype html>
<html lang="en">
  <body>
    <a href="/docs" class="link">Read the docs</a>
  </body>
</html>`,
  },
  {
    language: 'SQL',
    code: `SELECT name, count(*) AS chats
FROM users
JOIN chats ON chats.user_id = users.id
WHERE users.active = true
GROUP BY name;`,
  },
  {
    language: 'Markdown',
    code: `# Release notes

- **Fixed** the theme flash on load
- See [the Theme page](/web-platform/theme)`,
  },
  {
    language: 'Dockerfile',
    code: `FROM node:22-alpine
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile
CMD ["pnpm", "start"]`,
  },
  {
    language: 'diff',
    code: `--- a/theme.ts
+++ b/theme.ts
@@ -1,3 +1,3 @@
-  defaultTheme: 'dark',
+  defaultTheme: 'light',`,
  },
];

export function Languages() {
  const [picked, setPicked] = useState(SOURCES[0]!.language);
  const source =
    SOURCES.find((each) => each.language === picked) ?? SOURCES[0]!;
  return (
    <Panel>
      <div className="flex flex-col gap-3">
        <div
          role="group"
          aria-label="Language"
          className="flex flex-wrap gap-1"
        >
          {SOURCES.map((each) => (
            <Button
              key={each.language}
              size="xs"
              variant={each.language === picked ? 'secondary' : 'ghost'}
              aria-pressed={each.language === picked}
              onClick={() => setPicked(each.language)}
            >
              {each.language}
            </Button>
          ))}
        </div>
        <Code language={source.language}>{source.code}</Code>
      </div>
    </Panel>
  );
}

const NAMED = `const answer: number = 42; // the one`;

const NAMES: ReadonlyArray<string | undefined> = [
  'TypeScript',
  'ts',
  'mts',
  'src/answer.ts',
  'nonsense',
  undefined,
];

export function Names() {
  return (
    <Panel>
      <div className="flex flex-col gap-4">
        {NAMES.map((name) => (
          <Card
            key={name ?? 'none'}
            title={
              <code className="font-mono">
                {name === undefined ? 'no language' : `language="${name}"`}
              </code>
            }
            about={`languageOf finds ${languageOf(name)?.name ?? 'nothing: it stays plain'}.`}
          >
            <Code language={name} copy={false}>
              {NAMED}
            </Code>
          </Card>
        ))}
      </div>
    </Panel>
  );
}

export function Copying() {
  return (
    <Panel>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card
          title="With copy, the default"
          about="Point at it, or tab to it: the button shows at its top end."
        >
          <Code language="bash">{'pnpm add @kestack/web-platform'}</Code>
        </Card>
        <Card
          title="copy={false}"
          about="No button, for code that is only there to read."
        >
          <Code language="bash" copy={false}>
            {'pnpm add @kestack/web-platform'}
          </Code>
        </Card>
      </div>
    </Panel>
  );
}

const LONG = `import { Sidebar, SidebarClose, SidebarContent, SidebarHeader, SidebarLink, SidebarPanel, SidebarTrigger } from '@kestack/web-platform/ui/blocks/sidebar';
export const shell = 'one line, far wider than the box it sits in';`;

export function LongLine() {
  return (
    <Panel>
      <Code language="ts">{LONG}</Code>
    </Panel>
  );
}

const STREAMED = SOURCES[1]!.code;

const STREAMED_PATCH = `@@ -1,4 +1,5 @@
 export const Theme = createTheme({
-  defaultTheme: 'dark',
+  defaultTheme: 'light',
+  cookie: 'docs-theme',
 });`;

/** How far along the stream is, from 0 to 1, and a press that starts it again. */
function useStream(steps: number): readonly [number, () => void] {
  const [step, setStep] = useState(steps);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  // Started by the press, and stopped once it has shown it all.
  const stream = () => {
    if (timer.current !== null) clearInterval(timer.current);
    setStep(0);
    timer.current = setInterval(() => {
      setStep((at) => {
        if (at + 1 < steps) return at + 1;
        if (timer.current !== null) clearInterval(timer.current);
        timer.current = null;
        return steps;
      });
    }, 40);
  };
  return [step / steps, stream];
}

const upTo = (text: string, share: number) =>
  text.slice(0, Math.round(text.length * share));

export function Streaming() {
  const [share, stream] = useStream(40);
  const streaming = share < 1;
  return (
    <Panel>
      <div className="flex flex-col items-start gap-3">
        <Card
          title="Code"
          about="Plain while it grows, highlighted once it ends."
        >
          <Code language="tsx" streaming={streaming} className="w-full">
            {upTo(STREAMED, share)}
          </Code>
        </Card>
        <Card
          title="Diff"
          about="The same: its rows arrive plain, and color at the end."
        >
          <Diff
            patch={upTo(STREAMED_PATCH, share)}
            language="ts"
            streaming={streaming}
          />
        </Card>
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

/** Twenty lines, changed near the top and near the bottom, so the middle is left out. */
const LINES = Array.from(
  { length: 20 },
  (_, at) => `const line${at + 1} = ${at + 1};`,
);
const FAR_BEFORE = LINES.join('\n');
const FAR_AFTER = LINES.map((line, at) =>
  at === 1
    ? 'const line2 = 2; // changed'
    : at === 17
      ? 'const line18 = 18; // changed'
      : line,
)
  .filter((_, at) => at !== 18)
  .join('\n');

export function FromTexts() {
  return (
    <Panel>
      <div className="flex flex-col gap-4">
        <Card
          title="One change"
          about="Two lines added and one removed, with the unchanged lines around them."
        >
          <Diff before={BEFORE} after={AFTER} language="src/theme.ts" />
        </Card>
        <Card
          title="Changes far apart"
          about="Lines more than three from a change are left out; the ⋯ row says where."
        >
          <Diff before={FAR_BEFORE} after={FAR_AFTER} language="ts" />
        </Card>
      </div>
    </Panel>
  );
}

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

export function FromPatch() {
  return (
    <Panel>
      <Diff patch={PATCH} language="rs" />
    </Panel>
  );
}

export function NoChanges() {
  return (
    <Panel>
      <Diff before={BEFORE} after={BEFORE} language="ts" />
    </Panel>
  );
}

export function AsData() {
  const fromTexts = hunksOf(diffLines(BEFORE, AFTER));
  const fromPatch = parsePatch(PATCH);
  const rows = [
    { name: 'From the two texts', hunks: fromTexts },
    { name: 'From the patch', hunks: fromPatch },
  ];
  return (
    <Panel>
      <table className="w-full text-caption tabular-nums">
        <thead className="text-muted-foreground">
          <tr>
            <th className="py-1 text-start font-normal">Diff</th>
            <th className="py-1 text-end font-normal">Hunks</th>
            <th className="py-1 text-end font-normal">Added</th>
            <th className="py-1 text-end font-normal">Removed</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ name, hunks }) => {
            const { added, removed } = countOf(hunks);
            return (
              <tr key={name} className="border-t border-border">
                <td className="py-1.5">{name}</td>
                <td className="py-1.5 text-end">{hunks.length}</td>
                <td className="py-1.5 text-end">+{added}</td>
                <td className="py-1.5 text-end">−{removed}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}
