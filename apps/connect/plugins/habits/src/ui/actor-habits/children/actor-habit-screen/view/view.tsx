import { Trash2Icon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  type HabitScreenShape,
  heatmapOf,
  numbersOf,
} from '../logic/shared/index.ts';
import { Heading } from './heading.tsx';
import { Heatmap } from './heatmap.tsx';
import { Numbers } from './numbers.tsx';

type BodyProps = ViewPropsOf<typeof HabitScreenShape>;

export function Body({ model, props, send }: BodyProps) {
  const { habit, today } = props;
  const back = () => send({ _tag: 'BackAsked' });
  if (habit === null)
    return (
      <main className="mx-auto flex max-w-2xl flex-col items-start gap-4 p-4 sm:p-6">
        <p className="text-body text-muted-foreground">
          This habit is gone: it was deleted, maybe on another device.
        </p>
        <Button variant="secondary" onClick={back}>
          Back to habits
        </Button>
      </main>
    );
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-4 sm:p-6">
      <Heading
        name={habit.name}
        editing={model.editing}
        onBack={back}
        onOpen={() => send({ _tag: 'RenameOpened' })}
        onType={(name) => send({ _tag: 'NameTyped', name })}
        onCancel={() => send({ _tag: 'RenameCancelled' })}
        onSave={() => send({ _tag: 'RenameAsked' })}
      />
      <Numbers shown={numbersOf(habit, today)} />
      <Heatmap {...heatmapOf(habit, today)} today={today} />
      <div className="flex">
        <Button
          variant="destructive"
          onClick={() => send({ _tag: 'RemoveAsked' })}
        >
          <Trash2Icon aria-hidden />
          Delete habit
        </Button>
      </div>
    </main>
  );
}
