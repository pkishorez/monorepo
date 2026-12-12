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
  online,
}: {
  readonly self: BodyProps;
  readonly placeholder: string;
  readonly running?: boolean;
  readonly stopping?: boolean;
  readonly online: boolean;
}) {
  const { model, send } = self;
  return (
    <div className="-mx-4 -my-2 @3xl/page:-mx-8">
      <Composer
        onSend={() => send({ _tag: 'SendAsked' })}
        running={running}
        onStop={() => send({ _tag: 'StopAsked' })}
        stopDisabled={stopping || !online}
        sendDisabled={!online || model.message.trim() === ''}
        stopLabel="Stop"
      >
        <ComposerTextarea
          name="text"
          aria-label="Message"
          placeholder={online ? placeholder : 'Read-only for now'}
          value={model.message}
          disabled={!online}
          onChange={(event) =>
            send({ _tag: 'MessageDrafted', text: event.currentTarget.value })
          }
        />
      </Composer>
    </div>
  );
}
