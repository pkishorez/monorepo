import { blocksOf, Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { ReactNode } from 'react';
import { useCallback, useRef, useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Markdown as a model writes it: an answer with every kind of block,
 * the same answer streaming in, its blocks wrapped and left out, each
 * part on its own (headings and labels, text, lists, tables, code,
 * links), and pictures that open in the gallery.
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
    <article className="flex min-w-0 flex-col gap-3 rounded-xl border border-border p-4">
      <div className="space-y-0.5">
        <h4 className="text-label">{title}</h4>
        <p className="text-caption text-muted-foreground">{about}</p>
      </div>
      {children}
    </article>
  );
}

const ANSWER = `The theme is read before the first paint, so the page never flashes.

**What changes**

1. The cookie is read on the server.
2. The theme goes on \`<html>\` before anything is drawn.
3. \`useTheme\` switches it, and writes the cookie again.

A theme that is not known falls back to dark:

\`\`\`ts
export const themeOf = (cookie: string | undefined): Theme =>
  THEMES.includes(cookie as Theme) ? (cookie as Theme) : 'dark';
\`\`\`

| Theme    | Scheme | Use            |
| -------- | ------ | -------------- |
| light    | light  | The default    |
| midnight | dark   | Late at night  |

> A theme is only values: it never changes what a component draws.

- [x] Read on the server
- [ ] Synced across devices

More in [the Theme page](/web-platform/theme).`;

export function Answer() {
  return (
    <Panel>
      <Markdown className="p-2">{ANSWER}</Markdown>
    </Panel>
  );
}

export function Streaming() {
  const [shown, setShown] = useState(ANSWER.length);
  const streaming = shown < ANSWER.length;
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  // Started by the press, and stopped once it has shown it all.
  const stream = () => {
    if (timer.current !== null) clearInterval(timer.current);
    setShown(0);
    timer.current = setInterval(() => {
      setShown((at) => {
        if (at + 6 < ANSWER.length) return at + 6;
        if (timer.current !== null) clearInterval(timer.current);
        timer.current = null;
        return ANSWER.length;
      });
    }, 30);
  };
  return (
    <Panel>
      <div className="flex flex-col items-start gap-3 p-2">
        <Button variant="secondary" size="sm" onClick={stream}>
          Stream
        </Button>
        <Markdown streaming={streaming} className="w-full">
          {ANSWER.slice(0, shown)}
        </Markdown>
      </div>
    </Panel>
  );
}

const MEDIA = `Two views of the valley, side by side:

![The river through the valley](https://picsum.photos/id/1015/600/400) ![The range at dusk](https://picsum.photos/id/1018/600/340)

And a clip, playing in place:

![A flower opening](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4)`;

export function Media() {
  return (
    <Panel>
      <Markdown className="p-2">{MEDIA}</Markdown>
    </Panel>
  );
}

const BLOCKS = `# Release notes

The theme is read before the first paint.

- No flash on load
- The cookie is written again on switch

\`\`\`ts
const theme = themeOf(cookie);
\`\`\``;

export function Blocks() {
  const [from, setFrom] = useState(0);
  const count = blocksOf(BLOCKS).length;
  return (
    <Panel>
      <div className="flex flex-col gap-3 p-2">
        <div
          role="group"
          aria-label="From"
          className="flex flex-wrap items-center gap-1"
        >
          <span className="me-2 text-caption text-muted-foreground">from</span>
          {Array.from({ length: count }, (_, at) => (
            <Button
              key={at}
              size="xs"
              variant={at === from ? 'secondary' : 'ghost'}
              aria-pressed={at === from}
              onClick={() => setFrom(at)}
            >
              {at}
            </Button>
          ))}
        </div>
        <Markdown
          from={from}
          block={(at, drawn) => (
            <section className="relative my-2 rounded-lg border border-dashed border-border p-3 pt-6">
              <span className="absolute top-1 start-2 font-mono text-caption text-muted-foreground">
                block {at}
              </span>
              {drawn}
            </section>
          )}
        >
          {BLOCKS}
        </Markdown>
      </div>
    </Panel>
  );
}

const HEADINGS = `# A heading 1

## A heading 2

### A heading 3

#### A heading 4

Each is a step up in size, not in weight. Only the fourth is bold.`;

const LABELS = `**A label**

A paragraph of bold words alone is drawn as a small heading.

**Next**:

A colon after the words keeps it a label.

**Not a label:** words after the bold make it a plain paragraph.

**Steps a model wrote**
2. Read the cookie.
3. Set the theme.`;

export function Headings() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        <Card title="Headings" about="# to ####, as written.">
          <Markdown>{HEADINGS}</Markdown>
        </Card>
        <Card
          title="Labels"
          about="Bold words alone; and a list written straight under one is still a list."
        >
          <Markdown>{LABELS}</Markdown>
        </Card>
      </div>
    </Panel>
  );
}

const TEXT = `Words can be **bold**, *italic*, ~~struck through~~, or \`code in a line\`, a quiet chip with no backticks drawn.

> A quote is set off by a rule at its start, in the same words, never in italics.

A rule sets a part apart:

---

And the words carry on below it.`;

export function Text() {
  return (
    <Panel>
      <Markdown className="p-2">{TEXT}</Markdown>
    </Panel>
  );
}

const LISTS = `- A bullet is a hollow ring
- Hung in a gutter of its own, muted
  - A list inside an item sits a little apart

1. A number is muted too
2. Numbers line up, one width each
   1. Nested lists keep counting on their own

- [x] A task done
- [ ] A task to do

3. A list may start where it likes
4. And counts on from there`;

export function Lists() {
  return (
    <Panel>
      <Markdown className="p-2">{LISTS}</Markdown>
    </Panel>
  );
}

const TABLES = `| Theme    | Scheme | Use           |
| :------- | :----: | ------------: |
| light    | light  | The default   |
| midnight | dark   | Late at night |

A table wider than the text scrolls sideways:

| Computer    | Plugin | Instance | Status | Port | Started    | Version | Owner |
| ----------- | ------ | -------- | ------ | ---- | ---------- | ------- | ----- |
| ada-macbook | todos  | default  | ready  | 4100 | 2 hours ago | 0.4.12 | ada   |
| studio-mini | bot    | work     | idle   | 4101 | yesterday  | 0.4.11  | grace |`;

export function Tables() {
  return (
    <Panel>
      <Markdown className="p-2">{TABLES}</Markdown>
    </Panel>
  );
}

const CODE = `A fence with a language is highlighted:

\`\`\`py
def mean(values):
    return sum(values) / len(values)
\`\`\`

A fence with none stays plain, and still copies:

\`\`\`
$ pnpm test
  ✓ 42 passed
\`\`\`

So does code indented four spaces:

    make build && make install

And \`inline code\` is a chip in the line, with nothing to copy.`;

export function CodeBlocks() {
  return (
    <Panel>
      <Markdown className="p-2">{CODE}</Markdown>
    </Panel>
  );
}

const LINKS = `[The Theme page](/web-platform/theme) is a link within the app. [CommonMark](https://commonmark.org) leaves it, so it opens in a new tab.`;

const LONG_LINK = `See https://example.com/a/very/long/address/that/has/no/spaces/to/break/at/anywhere/along/its/length for more.`;

export function Links() {
  const [taken, setTaken] = useState<string | null>(null);
  // Takes over links within the app; the rest go on as they would.
  const onLinkClick = useCallback((href: string) => {
    if (!href.startsWith('/')) return false;
    setTaken(href);
    return true;
  }, []);
  return (
    <Panel>
      <div className="flex flex-col gap-3">
        <Card
          title="onLinkClick"
          about="Press each link. The app takes over the one within it; the other opens a new tab."
        >
          <Markdown onLinkClick={onLinkClick}>{LINKS}</Markdown>
          <p className="text-caption text-muted-foreground" aria-live="polite">
            {taken === null
              ? 'Nothing taken over yet.'
              : `Taken over: ${taken}`}
          </p>
        </Card>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card
            title="As it is"
            about="A long address breaks nowhere, and runs out of its box."
          >
            <div className="max-w-56 overflow-hidden">
              <Markdown>{LONG_LINK}</Markdown>
            </div>
          </Card>
          <Card
            title={
              <code className="font-mono">
                className=&quot;wrap-anywhere&quot;
              </code>
            }
            about="It breaks where it must, and stays in its box."
          >
            <div className="max-w-56">
              <Markdown className="wrap-anywhere">{LONG_LINK}</Markdown>
            </div>
          </Card>
        </div>
      </div>
    </Panel>
  );
}
