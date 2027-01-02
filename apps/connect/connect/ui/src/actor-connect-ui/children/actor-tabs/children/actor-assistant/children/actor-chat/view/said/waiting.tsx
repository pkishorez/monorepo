import { useRef } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { awayLine } from '../../../../../../../../shared/index.ts';
import { percentOf } from '../../../../../../shared/index.ts';
import type { ChatShape } from '../../shape.ts';
import { useComing } from '../files.tsx';

export function Waiting({
  self: { props, send },
  promptId,
}: {
  readonly self: Pick<ViewPropsOf<typeof ChatShape>, 'props' | 'send'>;
  readonly promptId: string;
}) {
  const { toSend, arrived } = useComing();
  const { unsent } = props;
  const message = unsent.find((one) => one.promptId === promptId);
  const files = toSend.filter((file) => file.promptId === promptId);
  const stopped = files.find((file) => file.problem !== null) ?? null;
  const fix = stopped?.problem?.fix ?? null;
  const why = message?.why ?? '';
  const isAway = awayLine(props.connections, props.computer) !== null;
  const line = isAway
    ? `Sent when ${props.computer.name} is back`
    : files.some((file) => !file.isThere)
      ? `Uploading, ${percentOf(files, arrived)}%`
      : unsent[0] === message
        ? 'Sending'
        : 'Sent after the message before it';
  return (
    <div className="flex flex-wrap items-center justify-end gap-x-1 pr-1">
      {why === '' ? (
        <p className="text-caption text-muted-foreground tabular-nums">
          {line}
        </p>
      ) : (
        <p
          role="alert"
          className="text-right text-caption text-pretty text-destructive"
        >
          {why}
        </p>
      )}
      {fix === 'TryAgain' && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => send({ _tag: 'FilesTriedAgain', promptId })}
        >
          Try again
        </Button>
      )}
      {fix === 'ChooseAgain' && stopped !== null && (
        <ChooseAgain
          name={stopped.name}
          onChosen={(file) =>
            send({ _tag: 'FileFound', fileId: stopped.fileId, file })
          }
        />
      )}
      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground"
        onClick={() => send({ _tag: 'TakeBackAsked', promptId })}
      >
        Cancel
      </Button>
    </div>
  );
}

function ChooseAgain({
  name,
  onChosen,
}: {
  readonly name: string;
  readonly onChosen: (file: File) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => picker.current?.click()}>
        Choose it
      </Button>
      <input
        ref={picker}
        type="file"
        hidden
        aria-label={`Choose ${name} again`}
        onChange={({ currentTarget }) => {
          const [file] = currentTarget.files ?? [];
          currentTarget.value = '';
          if (file !== undefined) onChosen(file);
        }}
      />
    </>
  );
}
