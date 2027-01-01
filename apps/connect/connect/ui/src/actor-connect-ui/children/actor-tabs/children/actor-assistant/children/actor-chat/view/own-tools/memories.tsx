import { Button } from '@kestack/web-platform/ui/components/button';
import { about } from '../../../../../../shared/index.ts';
import { SavingMark } from '../../../../../../view/shared/index.ts';
import { Card } from '../cards/card.tsx';
import type { CardProps } from '../cards/props.ts';

export function Remembered({
  card: {
    memory: { memoryId, text },
  },
  self: { props, send },
}: CardProps<'Remembered'>) {
  const { memories, removed } = props;
  const isKept = memories?.some((one) => one.memoryId === memoryId);
  const canUndo =
    removed?._tag === 'Memory' && removed.memory.memoryId === memoryId;
  return (
    <Card label={text}>
      <div className="flex items-start gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="text-label text-muted-foreground">
            {isKept === false ? 'Forgotten' : 'Remembered for every chat'}
          </p>
          <p className="text-control text-pretty wrap-anywhere">{text}</p>
        </div>
        <SavingMark
          about={about.memory(props.computer.computerId, memoryId)}
          name={text}
        />
      </div>
      {(isKept === true || canUndo) && (
        <div className="flex">
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              send(
                isKept === true
                  ? { _tag: 'ForgetAsked', memoryId }
                  : { _tag: 'UndoAsked' },
              )
            }
          >
            {isKept === true ? 'Forget' : 'Undo'}
          </Button>
        </div>
      )}
    </Card>
  );
}
