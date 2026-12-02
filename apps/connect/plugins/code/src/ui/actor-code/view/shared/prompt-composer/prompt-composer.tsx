import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { FileIcon, XIcon } from 'lucide-react';
import { Composer } from '@kestack/web-platform/ui/blocks/chat';
import {
  PromptAttach,
  PromptEditor,
  type PromptEditorHandle,
  type PromptTrigger,
} from '@kestack/web-platform/ui/blocks/prompt-editor';
import { Button } from '@kestack/web-platform/ui/components/button';
import type {
  Attachment,
  Harness,
  Skill,
  SkillSource,
} from '@kestack/connect-plugin-code/api';

const MOST_BYTES = 10 * 1024 * 1024;

const CHUNK = 0x8000;

const base64Of = (bytes: Uint8Array) => {
  let binary = '';
  for (let at = 0; at < bytes.length; at += CHUNK)
    binary += String.fromCharCode(...bytes.subarray(at, at + CHUNK));
  return btoa(binary);
};

const readFiles = async (files: ReadonlyArray<File>) => {
  const attachments: Array<Attachment> = [];
  const refused: Array<string> = [];
  for (const file of files) {
    if (file.size > MOST_BYTES) {
      refused.push(`${file.name} is over 10 MB, so it was left out.`);
      continue;
    }
    attachments.push({
      name: file.name,
      type: file.type || 'application/octet-stream',
      data: base64Of(new Uint8Array(await file.arrayBuffer())),
    });
  }
  return { attachments, refused };
};

const MARKS: Readonly<Record<Harness, string>> = {
  claude: '/',
  codex: '$',
  antigravity: '/',
};

const NO_TRIGGERS: ReadonlyArray<PromptTrigger> = [];

const GROUPS: Readonly<Record<SkillSource, string>> = {
  project: 'Project',
  personal: 'Personal',
  plugin: 'Plugins',
  system: 'System',
  other: 'Other',
};

const ORDER: ReadonlyArray<SkillSource> = [
  'project',
  'personal',
  'plugin',
  'system',
  'other',
];

const groupOf = ({ source = 'other', plugin }: Skill) =>
  source === 'plugin' && plugin !== undefined ? plugin : GROUPS[source];

const rankOf = (skill: Skill) => ORDER.indexOf(skill.source ?? 'other');

const sorted = (skills: ReadonlyArray<Skill>) =>
  skills.toSorted(
    (one, two) =>
      rankOf(one) - rankOf(two) ||
      groupOf(one).localeCompare(groupOf(two)) ||
      one.name.localeCompare(two.name),
  );

const grouped = (skills: ReadonlyArray<Skill>) =>
  new Set(skills.map(groupOf)).size > 1;

export type PromptComposerProps = {
  readonly harness: Harness | null;
  readonly skills: ReadonlyArray<Skill> | null;
  readonly attachments: ReadonlyArray<Attachment>;
  readonly refused: ReadonlyArray<string>;
  readonly sending: boolean;
  readonly reason: string | null;
  readonly chip: ReactNode;
  readonly end?: ReactNode;
  readonly sendLabel: string;
  readonly placeholder: string;
  readonly autoFocus?: boolean;
  readonly editor?: RefObject<PromptEditorHandle | null>;
  readonly onSend: (text: string) => void;
  readonly onAttached: (
    attachments: ReadonlyArray<Attachment>,
    refused: ReadonlyArray<string>,
  ) => void;
  readonly onRemove: (index: number) => void;
};

export function PromptComposer(props: PromptComposerProps) {
  const own = useRef<PromptEditorHandle>(null);
  const editor = props.editor ?? own;
  const { harness, skills } = props;

  const triggers = useMemo(() => {
    if (harness === null || skills === null || skills.length === 0)
      return NO_TRIGGERS;
    const mark = MARKS[harness];
    const headed = grouped(skills);
    return [
      {
        char: '/',
        kind: 'skill',
        label: 'Skills',
        items: sorted(skills).map((skill) => ({
          value: skill.name,
          label: skill.name,
          description: skill.description,
          ...(headed && { group: groupOf(skill) }),
        })),
        chip: (item) => ({
          label: `${mark}${item.label}`,
          text: `${mark}${item.label}`,
        }),
      } satisfies PromptTrigger,
    ];
  }, [harness, skills]);

  useEffect(() => {
    if (skills === null) return;
    const names = new Set(skills.map(({ name }) => name));
    editor.current?.dropChips(
      (chip) => chip.kind !== 'skill' || names.has(chip.value),
    );
  }, [skills, editor]);

  const attach = (files: ReadonlyArray<File>) => {
    void readFiles(files).then(({ attachments, refused }) =>
      props.onAttached(attachments, refused),
    );
  };
  const listed = props.attachments.length > 0 || props.refused.length > 0;

  return (
    <Composer
      data-zone-gesture="disabled"
      sendDisabled={props.sending}
      reason={props.reason ?? undefined}
      sendLabel={props.sendLabel}
      onSend={(form) => {
        const text = String(new FormData(form).get('prompt') ?? '');
        if (text.trim() !== '') props.onSend(text);
      }}
      attachments={
        listed && (
          <div className="flex flex-col gap-1">
            {props.attachments.length > 0 && (
              <ul aria-label="Attached files" className="flex flex-wrap gap-1">
                {props.attachments.map((attachment, index) => (
                  <li key={`${index}-${attachment.name}`}>
                    <Button
                      type="button"
                      variant="secondary"
                      size="xs"
                      disabled={props.sending}
                      aria-label={`Remove ${attachment.name}`}
                      onClick={() => props.onRemove(index)}
                    >
                      <FileIcon aria-hidden />
                      <span className="max-w-40 truncate">
                        {attachment.name}
                      </span>
                      <XIcon aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {props.refused.map((why) => (
              <p
                key={why}
                role="alert"
                className="text-caption text-pretty text-failed-foreground"
              >
                {why}
              </p>
            ))}
          </div>
        )
      }
      chips={
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <PromptAttach onFiles={attach} disabled={props.sending} />
          {props.chip}
          {props.end !== undefined && (
            <div className="ml-auto flex shrink-0 items-center gap-1">
              {props.end}
            </div>
          )}
        </div>
      }
    >
      <PromptEditor
        ref={editor}
        name="prompt"
        label="Prompt"
        placeholder={
          triggers.length > 0
            ? `${props.placeholder} / for skills`
            : props.placeholder
        }
        triggers={triggers}
        onFiles={attach}
        wholePage
        disabled={props.sending}
        autoFocus={props.autoFocus ?? false}
      />
    </Composer>
  );
}
