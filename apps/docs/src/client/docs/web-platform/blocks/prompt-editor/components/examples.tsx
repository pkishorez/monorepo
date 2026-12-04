import { Composer, Message } from '@kestack/web-platform/ui/blocks/chat';
import {
  PromptAttach,
  PromptEditor,
} from '@kestack/web-platform/ui/blocks/prompt-editor';
import type {
  PromptChip,
  PromptEditorHandle,
  PromptItem,
  PromptTrigger,
} from '@kestack/web-platform/ui/blocks/prompt-editor';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { FileTextIcon, ImageIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * The prompt editor in the Composer, with a `/` trigger that offers a few
 * made-up skills in their groups, the paperclip, and what was sent shown above it. Then a
 * long draft, three triggers of each shape with what the editor holds,
 * its handle pressed from buttons, its states, and how files come in.
 */

const skill = (
  group: string,
  label: string,
  description: string,
  keywords?: ReadonlyArray<string>,
): PromptItem => ({
  value: label,
  label,
  description,
  group,
  ...(keywords && { keywords }),
});

const SKILLS: PromptTrigger = {
  char: '/',
  kind: 'skill',
  label: 'Skills',
  items: [
    skill('Project', 'deploy', 'Ship this branch to the preview stage'),
    skill('Project', 'release', 'Cut a release with the changesets waiting'),
    skill('Personal', 'review', 'Review the change on this branch'),
    skill('Personal', 'commit', 'Commit with a message in the repo’s style'),
    skill('Personal', 'explain', 'Explain how a part of the code works'),
    skill('codex', 'codex:rescue', 'Hand a stuck task to Codex'),
    skill('codex', 'codex:review', 'Ask Codex for a second review'),
    skill('System', 'test', 'Write tests for what changed'),
    skill('System', 'simplify', 'Find what can be simpler, and make it so', [
      'refactor',
      'clean',
    ]),
  ],
};

const TRIGGERS = [SKILLS];

type Sent = { readonly id: string; readonly text: string };

export function InTheComposer() {
  const editor = useRef<PromptEditorHandle>(null);
  const [files, setFiles] = useState<ReadonlyArray<File>>([]);
  const [sent, setSent] = useState<ReadonlyArray<Sent>>([]);

  const add = (more: ReadonlyArray<File>) =>
    setFiles((now) => [...now, ...more]);

  const send = (form: HTMLFormElement) => {
    const text = String(new FormData(form).get('prompt') ?? '').trim();
    if (text === '' && files.length === 0) return;
    const named = files.map((file) => `[${file.name}]`).join(' ');
    setSent((now) => [
      ...now,
      {
        id: crypto.randomUUID(),
        text: [text, named].filter(Boolean).join('\n'),
      },
    ]);
    setFiles([]);
    editor.current?.clear();
  };

  return (
    <Panel>
      <div className="flex flex-col gap-4">
        {sent.length > 0 && (
          <div className="flex flex-col gap-3 px-4">
            {sent.map((each) => (
              <Message key={each.id} from="user">
                {each.text}
              </Message>
            ))}
          </div>
        )}
        <Composer
          onSend={send}
          attachments={
            files.length > 0 &&
            files.map((file, at) => (
              <Badge key={`${file.name}-${at}`} variant="secondary">
                <FileTextIcon aria-hidden />
                {file.name}
              </Badge>
            ))
          }
          chips={<PromptAttach onFiles={add} />}
        >
          <PromptEditor
            ref={editor}
            label="Prompt"
            placeholder="Ask anything, / for skills"
            triggers={TRIGGERS}
            onFiles={add}
          />
        </Composer>
      </div>
    </Panel>
  );
}

const LONG = Array.from(
  { length: 2000 },
  (_, line) =>
    `${line + 1}. A line of a long draft, as long as a pasted log or a spec, to type at the end of.`,
).join('\n');

export function LongDraft() {
  return (
    <Panel>
      <Composer onSend={() => {}}>
        <PromptEditor label="Prompt" defaultValue={LONG} triggers={TRIGGERS} />
      </Composer>
    </Panel>
  );
}

/* Three triggers, one of each shape: a list, a loader, and a list with no descriptions. */

const PATHS = [
  'src/ui/theme.ts',
  'src/ui/blocks/chat/composer.tsx',
  'src/ui/blocks/chat/message.tsx',
  'src/ui/blocks/prompt-editor/picker.tsx',
  'src/ui/components/button/button.tsx',
  'README.md',
];

const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** Files found as from a server: a short wait, dropped when the person types on. */
const findFiles = (query: string, signal: AbortSignal) =>
  new Promise<ReadonlyArray<PromptItem>>((done, fail) => {
    const timer = setTimeout(
      () =>
        done(
          PATHS.filter((path) =>
            path.toLowerCase().includes(query.toLowerCase()),
          ).map((path) => ({
            value: path,
            label: nameOf(path),
            description: path,
            keywords: [path],
          })),
        ),
      300,
    );
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      fail(signal.reason);
    });
  });

const FILES: PromptTrigger = {
  char: '@',
  kind: 'file',
  label: 'Files',
  items: findFiles,
  chip: (item) => ({ label: item.label, text: `@${item.value}` }),
};

const BRANCHES: PromptTrigger = {
  char: '#',
  kind: 'branch',
  label: 'Branches',
  items: ['main', 'feat/code-plugin', 'fix/theme-flash'].map((name) => ({
    value: name,
    label: name,
  })),
};

const ALL_TRIGGERS = [SKILLS, FILES, BRANCHES];

/** What the editor holds now: its text as sent, and its chips. */
function Readout({
  text,
  chips,
}: {
  readonly text: string;
  readonly chips: ReadonlyArray<PromptChip>;
}) {
  return (
    <dl className="mx-4 mt-3 grid gap-2 rounded-lg bg-muted/40 p-3 text-caption">
      <dt className="text-muted-foreground">Sent as</dt>
      <dd className="font-mono break-all whitespace-pre-wrap">
        {text === '' ? '(empty)' : text}
      </dd>
      <dt className="text-muted-foreground">chips()</dt>
      <dd className="font-mono">
        {chips.length === 0
          ? '(none)'
          : chips.map((chip, at) => (
              <div key={`${chip.value}-${at}`}>
                {`{ kind: '${chip.kind}', value: '${chip.value}', label: '${chip.label}', text: '${chip.text}' }`}
              </div>
            ))}
      </dd>
    </dl>
  );
}

/** Keeps a readout of an editor in step as its text changes. */
const useReadout = () => {
  const editor = useRef<PromptEditorHandle>(null);
  const [text, setText] = useState('');
  const [chips, setChips] = useState<ReadonlyArray<PromptChip>>([]);
  const changed = (now: string) => {
    setText(now);
    setChips(editor.current?.chips() ?? []);
  };
  return { editor, text, chips, changed };
};

export function Triggers() {
  const { editor, text, chips, changed } = useReadout();
  return (
    <Panel>
      <Composer onSend={() => editor.current?.clear()}>
        <PromptEditor
          ref={editor}
          label="Prompt"
          placeholder="/ for skills, @ for files, # for branches"
          triggers={ALL_TRIGGERS}
          onChange={changed}
        />
      </Composer>
      <Readout text={text} chips={chips} />
    </Panel>
  );
}

export function Handle() {
  const { editor, text, chips, changed } = useReadout();
  const run = (what: (handle: PromptEditorHandle) => void) => () => {
    const handle = editor.current;
    if (handle === null) return;
    what(handle);
    // clear() and dropChips() change the text, so onChange keeps up; read
    // once more for the ones that only move focus.
    changed(handle.text());
  };
  return (
    <Panel>
      <div className="mb-3 flex flex-wrap gap-2 px-4">
        <Button variant="secondary" size="sm" onClick={run((h) => h.focus())}>
          focus()
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onMouseDown={(event) => event.preventDefault()}
          onClick={run((h) => h.insert('please '))}
        >
          insert('please ')
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={run((h) => h.dropChips((chip) => chip.kind !== 'file'))}
        >
          Drop the files
        </Button>
        <Button variant="secondary" size="sm" onClick={run((h) => h.clear())}>
          clear()
        </Button>
      </div>
      <Composer onSend={() => editor.current?.clear()}>
        <PromptEditor
          ref={editor}
          label="Prompt"
          defaultValue="Look at "
          placeholder="@ for files, / for skills"
          triggers={ALL_TRIGGERS}
          onChange={changed}
        />
      </Composer>
      <Readout text={text} chips={chips} />
    </Panel>
  );
}

/** One case of the editor: a title, a line on what it shows, and the editor drawn. */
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

const noop = () => {};

export function States() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        <Case
          title="Empty"
          about="Its placeholder shows until something is typed."
        >
          <Composer onSend={noop}>
            <PromptEditor label="Prompt" placeholder="Ask anything" />
          </Composer>
        </Case>
        <Case
          title="With a draft"
          about="defaultValue is what it holds at first, the caret at its end."
        >
          <Composer onSend={noop}>
            <PromptEditor
              label="Prompt"
              defaultValue="Review the change on this branch, and"
              triggers={TRIGGERS}
            />
          </Composer>
        </Case>
        <Case
          title="No triggers"
          about="Without triggers nothing opens: / and @ stay text."
        >
          <Composer onSend={noop}>
            <PromptEditor
              label="Prompt"
              placeholder="Type /review: it stays text"
            />
          </Composer>
        </Case>
        <Case
          title="Off"
          about="disabled: nothing can be typed, pasted or dropped."
        >
          <Composer
            onSend={noop}
            reason="This computer is offline."
            chips={<PromptAttach onFiles={noop} disabled />}
          >
            <PromptEditor
              label="Prompt"
              placeholder="Ask anything"
              onFiles={noop}
              disabled
            />
          </Composer>
        </Case>
      </div>
    </Panel>
  );
}

export function Files() {
  const [wholePage, setWholePage] = useState(false);
  const [files, setFiles] = useState<ReadonlyArray<File>>([]);
  const add = (more: ReadonlyArray<File>) =>
    setFiles((now) => [...now, ...more]);
  return (
    <Panel>
      <label className="mb-3 flex items-center justify-between gap-3 px-4 text-label">
        Take pastes and drops anywhere on the page
        <Switch checked={wholePage} onCheckedChange={setWholePage} />
      </label>
      <Composer
        onSend={() => setFiles([])}
        attachments={
          files.length > 0 &&
          files.map((file, at) => (
            <Badge key={`${file.name}-${at}`} variant="secondary">
              <ImageIcon aria-hidden />
              {file.name}
            </Badge>
          ))
        }
        chips={
          <PromptAttach onFiles={add} accept="image/*" label="Attach images" />
        }
      >
        <PromptEditor
          label="Prompt"
          placeholder="Drop an image here, or anywhere once the switch is on"
          onFiles={add}
          wholePage={wholePage}
        />
      </Composer>
    </Panel>
  );
}
