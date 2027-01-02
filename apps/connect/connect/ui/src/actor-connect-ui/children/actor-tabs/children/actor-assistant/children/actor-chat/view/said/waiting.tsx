import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { awayLine } from '../../../../../../../../shared/index.ts';
import type { FileToSend } from '../../../../../../../../../replica/index.ts';
import { percentOf } from '../../../../../../shared/index.ts';
import type { ChatShape } from '../../shape.ts';

export function Waiting({
  self: { props, send },
  toSend,
  promptId,
}: {
  readonly self: Pick<ViewPropsOf<typeof ChatShape>, 'props' | 'send'>;
  readonly toSend: ReadonlyArray<FileToSend>;
  readonly promptId: string;
}) {
  const files = toSend.filter((file) => file.promptId === promptId);
  const why = props.unsent.find((one) => one.promptId === promptId)?.why ?? '';
  const problem = files.find((file) => file.problem !== null)?.problem ?? null;
  const isThere = files.every((file) => file.isThere);
  const isAway = awayLine(props.connections, props.computer) !== null;
  const line = isThere
    ? 'Sent after the message before it'
    : isAway
      ? `Sent when ${props.computer.name} is back`
      : `Uploading, ${percentOf(files)}%`;
  return (
    <div className="flex flex-wrap items-center justify-end gap-x-1 pr-1">
      {problem === null ? (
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
      {problem?.isLost === false && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => send({ _tag: 'FilesTriedAgain', promptId })}
        >
          Try again
        </Button>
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
