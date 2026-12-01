import { Composer, Message } from '@kestack/web-platform/ui/blocks/chat';
import {
  PromptAttach,
  PromptEditor,
} from '@kestack/web-platform/ui/blocks/prompt-editor';
import type {
  PromptEditorHandle,
  PromptTrigger,
} from '@kestack/web-platform/ui/blocks/prompt-editor';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { FileTextIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * The prompt editor in the Composer, with a `/` trigger that offers a few
 * made-up skills, the paperclip, and what was sent shown above it.
 */

const SKILLS: PromptTrigger = {
  char: '/',
  kind: 'skill',
  label: 'Skills',
  items: [
    {
      value: 'review',
      label: 'review',
      description: 'Review the change on this branch',
    },
    {
      value: 'test',
      label: 'test',
      description: 'Write tests for what changed',
    },
    {
      value: 'commit',
      label: 'commit',
      description: 'Commit with a message in the repo’s style',
    },
    {
      value: 'explain',
      label: 'explain',
      description: 'Explain how a part of the code works',
    },
    {
      value: 'simplify',
      label: 'simplify',
      description: 'Find what can be simpler, and make it so',
      keywords: ['refactor', 'clean'],
    },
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
