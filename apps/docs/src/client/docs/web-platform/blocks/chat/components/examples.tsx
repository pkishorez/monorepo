import {
  Composer,
  ComposerTextarea,
  Message,
  MessageActions,
  Transcript,
  Writing,
} from '@kestack/web-platform/ui/blocks/chat';
import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { FileTextIcon, PaperclipIcon } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * A conversation of two thousand messages, made up on the spot, that the
 * transcript pages through fifty at a time, older pages arriving after a
 * short wait as from a server; sending streams a reply in. Then a message
 * on its own, and the composer with attachments and chips.
 */

type Said = {
  readonly id: string;
  readonly from: 'user' | 'reply';
  readonly text: string;
  readonly streaming?: boolean;
};

const TOTAL = 2000;
const PAGE = 50;
const WAIT_MS = 500;

const QUESTIONS = [
  'Why does the list jump when a page of older messages arrives?',
  'Can you make the theme switch without a flash?',
  'What does this function do?',
  'Rename `user` to `person` everywhere in the module.',
  'Is there a faster way to read the whole file?',
  'Add a test for the empty case.',
];

const PARAGRAPHS = [
  'The view keeps the message at its top exactly where it was, so a page arriving above moves nothing you can see.',
  'Each block is parsed once; only the last one is parsed again while words stream in, however long the answer is.',
  'A guess stands in for every message not yet measured: the mean of those that were, so a page arrives about as tall as it will be.',
  'Nothing scrolls by itself. When you send, your message goes near the top, and the reply grows into the room under it.',
];

const CODE = `\`\`\`ts
export const topsOf = (keys: string[], heights: Map<string, number>, guess: number) => {
  const tops = new Float64Array(keys.length + 1);
  for (let i = 0; i < keys.length; i++)
    tops[i + 1] = tops[i] + (heights.get(keys[i]) ?? guess);
  return tops;
};
\`\`\``;

/** A reply of one to five parts, the same for the same number. */
const replyOf = (n: number) => {
  const parts: string[] = [];
  const many = 1 + ((n * 7) % 5);
  for (let i = 0; i < many; i++) {
    const kind = (n + i * 3) % 6;
    if (kind === 4) parts.push(CODE);
    else if (kind === 5)
      parts.push(
        '- One thing\n- Another thing\n- A last thing, a little longer than the others',
      );
    else parts.push(PARAGRAPHS[(n + i) % PARAGRAPHS.length]!);
  }
  return parts.join('\n\n');
};

const saidAt = (n: number): Said =>
  n % 2 === 0
    ? {
        id: `m${n}`,
        from: 'user',
        text: `${QUESTIONS[(n / 2) % QUESTIONS.length]} (#${n / 2 + 1})`,
      }
    : { id: `m${n}`, from: 'reply', text: replyOf(n) };

const pageBefore = (first: number) =>
  Array.from({ length: Math.min(PAGE, first) }, (_, i) =>
    saidAt(first - Math.min(PAGE, first) + i),
  );

const STREAMED = `Here is how it stays still.

1. Every scroll of yours sets an anchor: the message at the top of the view, and how far down it starts.
2. After anything else moves, the view is put back so that message is where the anchor says.
3. Older pages arrive above; their room is a guess until they are measured, and the anchor hides the difference.

${CODE}

That is the whole of it: one anchor, put back after every change.`;

function Said({ said }: { readonly said: Said }) {
  if (said.from === 'user') return <Message from="user">{said.text}</Message>;
  return (
    <Message from="reply">
      <Markdown streaming={said.streaming === true}>{said.text}</Markdown>
      {said.streaming ? (
        <Writing label="The reply is being written" />
      ) : (
        <MessageActions>
          <CopyButton text={said.text} label="Copy the reply" flush="start" />
        </MessageActions>
      )}
    </Message>
  );
}

const draw = (said: Said) => <Said said={said} />;
const keyOf = (said: Said) => said.id;

export function Conversation() {
  const [items, setItems] = useState<ReadonlyArray<Said>>(() =>
    pageBefore(TOTAL),
  );
  const [first, setFirst] = useState(TOTAL - PAGE);
  const [pinned, setPinned] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const older = useCallback(
    () =>
      new Promise<void>((done) =>
        setTimeout(() => {
          setFirst((at) => {
            const page = pageBefore(at);
            setItems((now) => [...page, ...now]);
            return at - page.length;
          });
          done();
        }, WAIT_MS),
      ),
    [],
  );

  const stop = () => {
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
    setRunning(false);
    setItems((now) =>
      now.map((said) =>
        said.streaming ? { ...said, streaming: false } : said,
      ),
    );
  };

  const send = (form: HTMLFormElement) => {
    const field = form.elements.namedItem('text') as HTMLTextAreaElement;
    const text = field.value.trim();
    if (text === '') return;
    field.value = '';
    const id = crypto.randomUUID();
    const reply = `${id}-reply`;
    setItems((now) => [
      ...now,
      { id, from: 'user', text },
      { id: reply, from: 'reply', text: '', streaming: true },
    ]);
    setPinned(id);
    setRunning(true);
    let shown = 0;
    timer.current = setInterval(() => {
      shown = Math.min(shown + 4, STREAMED.length);
      setItems((now) =>
        now.map((said) =>
          said.id === reply
            ? {
                ...said,
                text: STREAMED.slice(0, shown),
                streaming: shown < STREAMED.length,
              }
            : said,
        ),
      );
      if (shown >= STREAMED.length) stop();
    }, 40);
  };

  return (
    <Panel>
      <div className="flex h-[36rem] flex-col">
        <Transcript
          items={items}
          keyOf={keyOf}
          hasOlder={first > 0}
          onOlder={older}
          pinned={pinned}
        >
          {draw}
        </Transcript>
        <Composer
          onSend={send}
          running={running}
          onStop={stop}
          stopLabel="Stop the reply"
        >
          <ComposerTextarea
            name="text"
            aria-label="Message"
            placeholder="Send something to see the reply stream in"
          />
        </Composer>
      </div>
    </Panel>
  );
}

export function Messages() {
  return (
    <Panel>
      <div className="flex flex-col gap-10 p-2">
        <Message from="user">
          Can the list keep its place as pages load?
        </Message>
        <Message from="reply">
          <Markdown>{PARAGRAPHS[0]!}</Markdown>
          <MessageActions>
            <CopyButton
              text={PARAGRAPHS[0]!}
              label="Copy the reply"
              flush="start"
            />
          </MessageActions>
        </Message>
        <Message from="reply">
          <Writing label="The reply is being written" />
        </Message>
      </div>
    </Panel>
  );
}

export function Attachments() {
  return (
    <Panel>
      <Composer
        onSend={() => {}}
        attachments={['notes.md', 'screenshot.png'].map((file) => (
          <Badge key={file} variant="secondary">
            <FileTextIcon aria-hidden />
            {file}
          </Badge>
        ))}
        chips={
          <>
            <Button variant="ghost" size="icon-sm" aria-label="Attach a file">
              <PaperclipIcon aria-hidden />
            </Button>
            <Button variant="ghost" size="xs">
              Opus · Auto
            </Button>
          </>
        }
      >
        <ComposerTextarea
          name="text"
          aria-label="Message"
          placeholder="Ask anything"
        />
      </Composer>
    </Panel>
  );
}
