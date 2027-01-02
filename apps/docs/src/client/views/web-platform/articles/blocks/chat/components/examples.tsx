import {
  AgentRow,
  Composer,
  ComposerTextarea,
  FileRow,
  Media,
  MediaRow,
  Message,
  MessageActions,
  Steps,
  Transcript,
  Writing,
} from '@kestack/web-platform/ui/blocks/chat';
import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  FileTextIcon,
  MessageSquareIcon,
  PaperclipIcon,
  RotateCcwIcon,
  XIcon,
} from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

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
  'Nothing scrolls by itself. When you send, your message glides to the middle, and the reply grows into the room under it.',
];

const CODE = `\`\`\`ts
export const topsOf = (keys: string[], heights: Map<string, number>, guess: number) => {
  const tops = new Float64Array(keys.length + 1);
  for (let i = 0; i < keys.length; i++)
    tops[i + 1] = tops[i] + (heights.get(keys[i]) ?? guess);
  return tops;
};
\`\`\``;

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

export function NewChat() {
  const [items, setItems] = useState<ReadonlyArray<Said>>([]);
  const [pinned, setPinned] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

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
    setTimeout(() => {
      setItems((now) =>
        now.map((said) =>
          said.id === reply
            ? { ...said, text: PARAGRAPHS[now.length % 4]!, streaming: false }
            : said,
        ),
      );
      setRunning(false);
    }, 1200);
  };

  return (
    <Panel>
      <div className="flex h-[24rem] flex-col">
        {items.length === 0 ? (
          <Empty className="flex-1">
            <EmptyIcon>
              <MessageSquareIcon aria-hidden />
            </EmptyIcon>
            <EmptyTitle>A new conversation</EmptyTitle>
            <EmptyDescription>Send the first message below.</EmptyDescription>
          </Empty>
        ) : (
          <Transcript
            items={items}
            keyOf={keyOf}
            pinned={pinned}
            label="A new conversation"
          >
            {draw}
          </Transcript>
        )}
        <Composer onSend={send} running={running} stopDisabled>
          <ComposerTextarea
            name="text"
            aria-label="Message"
            placeholder="Say hello"
          />
        </Composer>
      </div>
    </Panel>
  );
}

function Case({
  title,
  about,
  children,
}: {
  readonly title: string;
  readonly about: string;
  readonly children: ReactNode;
}) {
  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-xl border border-border p-4">
      <div className="flex min-h-20 flex-col justify-center rounded-lg bg-muted/30 py-3">
        {children}
      </div>
      <div className="space-y-1">
        <h4 className="text-label">{title}</h4>
        <p className="text-caption text-muted-foreground">{about}</p>
      </div>
    </article>
  );
}

const MULTILINE = `Two things:
1. the list jumps on load
2. the theme flashes

Logs at https://example.com/a/very/long/link/that/has/no/spaces/to/break/at/anywhere`;

const TOOL_CLASS = 'text-caption text-muted-foreground';

export function Messages() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        <Case
          title="From the person"
          about="A bubble at the end of the line, never wider than 80%."
        >
          <Message from="user">Can the list keep its place?</Message>
        </Case>
        <Case
          title="Kept as typed"
          about="Its lines stay, and a long link breaks anywhere rather than overflow."
        >
          <Message from="user">{MULTILINE}</Message>
        </Case>
        <Case
          title="A reply"
          about="Open text at a reading measure, holding whatever the caller draws."
        >
          <Message from="reply">
            <Markdown>{PARAGRAPHS[3]!}</Markdown>
          </Message>
        </Case>
        <Case
          title="With actions"
          about="Quiet buttons under it, the first on the text's edge."
        >
          <Message from="reply">
            <Markdown>{PARAGRAPHS[0]!}</Markdown>
            <MessageActions>
              <CopyButton
                text={PARAGRAPHS[0]!}
                label="Copy the reply"
                flush="start"
              />
              <Button variant="quiet" size="icon-sm" aria-label="Try again">
                <RotateCcwIcon aria-hidden />
              </Button>
            </MessageActions>
          </Message>
        </Case>
        <Case
          title="Being written"
          about="Writing alone, before the first word arrives."
        >
          <Message from="reply">
            <Writing label="The reply is being written" />
          </Message>
        </Case>
        <Case
          title="Words arriving"
          about="A tool's line, the text so far, and Writing under it."
        >
          <Message from="reply">
            <p className={TOOL_CLASS}>Read src/ui/theme.ts</p>
            <Markdown streaming>{PARAGRAPHS[1]!}</Markdown>
            <Writing label="The reply is being written" />
          </Message>
        </Case>
      </div>
    </Panel>
  );
}

const noop = () => {};

function Field({ placeholder }: { readonly placeholder: string }) {
  return (
    <ComposerTextarea
      name="text"
      aria-label="Message"
      placeholder={placeholder}
    />
  );
}

export function ComposerStates() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        <Case
          title="Ready"
          about="The editor and Send on one line. Type and press Enter."
        >
          <Composer onSend={noop}>
            <Field placeholder="Ask anything" />
          </Composer>
        </Case>
        <Case
          title="Running"
          about="A reply is being written: Stop in place of Send."
        >
          <Composer
            onSend={noop}
            running
            onStop={noop}
            stopLabel="Stop the reply"
          >
            <Field placeholder="Ask a follow-up" />
          </Composer>
        </Case>
        <Case
          title="Send held back"
          about="sendDisabled, as while the last message is on its way."
        >
          <Composer onSend={noop} sendDisabled>
            <Field placeholder="Sending…" />
          </Composer>
        </Case>
        <Case
          title="Stop held back"
          about="running with stopDisabled, as once Stop was pressed."
        >
          <Composer onSend={noop} running stopDisabled>
            <Field placeholder="Stopping…" />
          </Composer>
        </Case>
        <Case
          title="Off, with a reason"
          about="reason turns it off and says why under the box."
        >
          <Composer
            onSend={noop}
            reason="This computer is offline. You can send once it is back."
          >
            <ComposerTextarea name="text" aria-label="Message" disabled />
          </Composer>
        </Case>
        <Case
          title="Its own labels"
          about="sendLabel and stopLabel name the button for screen readers."
        >
          <Composer onSend={noop} sendLabel="Ask the bot">
            <Field placeholder="Ask the bot" />
          </Composer>
        </Case>
      </div>
    </Panel>
  );
}

const FILES = ['notes.md', 'screenshot.png', 'trace.json', 'spec.pdf'];

export function Attachments() {
  const [files, setFiles] = useState<ReadonlyArray<string>>(FILES.slice(0, 2));
  const attach = () =>
    setFiles((now) => [
      ...now,
      FILES[now.length % FILES.length]!.replace('.', `-${now.length + 1}.`),
    ]);
  const remove = (at: number) =>
    setFiles((now) => now.filter((_, each) => each !== at));
  return (
    <Panel>
      <Composer
        onSend={noop}
        attachments={
          files.length > 0 &&
          files.map((file, at) => (
            <Button
              key={`${file}-${at}`}
              variant="secondary"
              size="xs"
              aria-label={`Remove ${file}`}
              onClick={() => remove(at)}
            >
              <FileTextIcon aria-hidden />
              {file}
              <XIcon aria-hidden />
            </Button>
          ))
        }
        chips={
          <>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Attach a file"
              onClick={attach}
            >
              <PaperclipIcon aria-hidden />
            </Button>
            <Button variant="ghost" size="xs">
              Opus · Auto
            </Button>
          </>
        }
      >
        <Field placeholder="Ask anything" />
      </Composer>
    </Panel>
  );
}

const PICTURES = ['/study-0.jpg', '/study-1.jpg', '/study-2.jpg'];

export function Work() {
  const [since] = useState(() => Date.now());
  const [isOpen, setOpen] = useState(false);
  return (
    <Panel>
      <div className="flex flex-col items-start gap-4">
        <Steps count={5} since={since - 80_000} until={since} />
        <MediaRow label="Pictures from the steps">
          {PICTURES.map((address, at) => (
            <Media
              key={address}
              kind="picture"
              size="row"
              name={`Study ${at + 1}`}
              address={address}
            />
          ))}
        </MediaRow>
        <AgentRow
          name="Compare the studies"
          status="working"
          since={since}
          until={null}
          isOpen={isOpen}
          onOpen={() => setOpen((was) => !was)}
        />
        <FileRow
          name="field-notes.html"
          bytes={4_200}
          address="/field-notes.html"
        />
        <FileRow name="old-notes.pdf" bytes={null} address={null} isGone />
      </div>
    </Panel>
  );
}
