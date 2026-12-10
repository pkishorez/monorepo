import {
  Composer,
  ComposerTextarea,
} from '@kestack/web-platform/ui/blocks/chat';
import type { BodyProps } from './props.ts';

export function Ask({
  self,
  placeholder,
  running = false,
  stopping = false,
  reason,
}: {
  readonly self: BodyProps;
  readonly placeholder: string;
  readonly running?: boolean;
  readonly stopping?: boolean;
  readonly reason?: string | undefined;
}) {
  const { model, send } = self;
  return (
    <div className="-mx-4 -my-2 @3xl/page:-mx-8">
      <Composer
        onSend={() => send({ _tag: 'SendAsked' })}
        running={running}
        onStop={() => send({ _tag: 'StopAsked' })}
        stopDisabled={stopping}
        sendDisabled={model.message.trim() === ''}
        stopLabel="Stop"
        {...(reason === undefined ? {} : { reason })}
      >
        <ComposerTextarea
          name="text"
          aria-label="Message"
          placeholder={placeholder}
          value={model.message}
          disabled={reason !== undefined}
          onChange={(event) =>
            send({ _tag: 'MessageDrafted', text: event.currentTarget.value })
          }
        />
      </Composer>
    </div>
  );
}
