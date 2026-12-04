import { useEffect, useRef } from 'react';
import {
  Composer as ComposerShell,
  ComposerTextarea,
} from '@kestack/web-platform/ui/blocks/chat';
import { PROMPT_MAX } from '@kestack/connect-plugin-bot/api';
import { COARSE } from '../../../view/shared/index.ts';

type ComposerProps = {
  readonly running: boolean;
  readonly sending: boolean;
  readonly stopping: boolean;
  readonly reason: string | null;
  readonly delivered: string | null;
  readonly onSend: (id: string, text: string) => void;
  readonly onStop: () => void;
};

export function Composer(props: ComposerProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  const pending = useRef<{ id: string; text: string } | null>(null);
  const closed = props.reason !== null;
  useEffect(() => {
    if (!matchMedia(COARSE).matches) field.current?.focus();
  }, []);
  useEffect(() => {
    const sent = pending.current;
    if (sent === null || sent.id !== props.delivered) return;
    pending.current = null;
    if (field.current?.value === sent.text) field.current.value = '';
  }, [props.delivered]);
  return (
    <ComposerShell
      data-zone-gesture="disabled"
      running={props.running}
      sendDisabled={props.sending}
      stopDisabled={props.stopping}
      reason={props.reason}
      sendLabel="Send message"
      stopLabel="Stop Claude"
      onStop={props.onStop}
      onSend={(form) => {
        const text = String(new FormData(form).get('text') ?? '');
        if (text.trim() === '') return;
        const sent = { id: crypto.randomUUID(), text };
        pending.current = sent;
        props.onSend(sent.id, sent.text);
      }}
    >
      <ComposerTextarea
        ref={field}
        name="text"
        aria-label="Message Claude"
        maxLength={PROMPT_MAX}
        disabled={closed}
        placeholder={props.running ? 'Claude is answering…' : 'Message Claude'}
      />
    </ComposerShell>
  );
}
