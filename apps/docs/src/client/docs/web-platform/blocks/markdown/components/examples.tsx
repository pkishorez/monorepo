import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { Button } from '@kestack/web-platform/ui/components/button';
import { useRef, useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Markdown as a model writes it: an answer with every kind of block,
 * the same answer streaming in, and pictures that open in the gallery.
 */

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
