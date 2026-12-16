import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Composer,
  ComposerTextarea,
  Message,
  Transcript,
} from '@kestack/web-platform/ui/blocks/chat';
import { MessageCircleIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Launcher } from '@kestack/web-platform/ui/components/launcher';

type Line = {
  readonly id: string;
  readonly from: 'user' | 'reply';
  readonly text: string;
};

const REPLY =
  'Here is what I found on this page. I can tidy it up for you, or leave it as it is.';

function Chat() {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<ReadonlyArray<Line>>([
    { id: 'hello', from: 'reply', text: 'Ask me anything about this page.' },
  ]);
  const [tool, setTool] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const send = (form: HTMLFormElement) => {
    const text = String(new FormData(form).get('text') ?? '').trim();
    if (text === '') return;
    form.reset();
    const id = `${Date.now()}`;
    setLines((now) => [...now, { id, from: 'user', text }]);
    setPinned(id);
    setTool('Reading the page');
    let shown = 0;
    const step = () => {
      shown += 3;
      setTool(null);
      setLines((now) => [
        ...now.filter((line) => line.id !== `${id}-r`),
        { id: `${id}-r`, from: 'reply', text: REPLY.slice(0, shown) },
      ]);
      if (shown < REPLY.length) timers.current.push(setTimeout(step, 24));
    };
    timers.current.push(setTimeout(step, 700));
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Chat about this page"
        onClick={() => setOpen(true)}
        className="absolute top-4 right-4"
      >
        <MessageCircleIcon aria-hidden />
      </Button>
      <Launcher
        label="Chat about this page"
        open={open}
        onOpenChange={setOpen}
        focusOnOpen={field}
        header={
          <span className="truncate px-2 text-label font-medium">Chat</span>
        }
        dock={
          <Composer onSend={send}>
            <ComposerTextarea
              ref={field}
              name="text"
              placeholder="Ask anything"
            />
          </Composer>
        }
      >
        <Transcript
          items={lines}
          keyOf={(line) => line.id}
          pinned={pinned}
          follow
        >
          {(line) => (
            <Message from={line.from}>
              {line.text}
              {line.from === 'reply' &&
              tool !== null &&
              line === lines.at(-1) ? (
                <Activity>{tool}</Activity>
              ) : null}
            </Message>
          )}
        </Transcript>
      </Launcher>
    </>
  );
}

export default function LauncherFixture() {
  return (
    <div className="relative min-h-dvh bg-background p-6 text-foreground">
      <h1 className="text-lede font-semibold">A page with a Launcher</h1>
      <p className="mt-2 max-w-prose text-body text-muted-foreground">
        Press the chat button at the top right. On a phone it opens half the
        page high: pull it up to fill the page, down to put it away.
      </p>
      <Chat />
    </div>
  );
}
