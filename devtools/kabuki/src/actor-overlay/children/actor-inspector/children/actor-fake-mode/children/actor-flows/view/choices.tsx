import { cn } from '@kestack/web-platform/ui/foundations';
import type { ChoiceGroup, ChoiceRow } from '../shape.ts';
import { Fold } from './fold.tsx';
import { PRESS } from './press.ts';

const ROW =
  'flex min-h-11 min-w-0 flex-1 rounded-inset px-2 py-2 text-left pointer-fine:min-h-9 pointer-fine:py-1.5';

function Choice({
  choice: { name, about },
  isInFold,
  onPick,
}: {
  readonly choice: ChoiceRow;
  readonly isInFold: boolean;
  readonly onPick: () => void;
}) {
  return (
    <li className="flex">
      <button
        type="button"
        aria-label={name}
        onClick={onPick}
        className={cn(
          ROW,
          'flex-col justify-center',
          PRESS,
          isInFold && 'ps-7.5',
        )}
      >
        <span className="text-control text-pretty">{name}</span>
        {about !== null && (
          <span className="text-caption text-pretty text-muted-foreground">
            {about}
          </span>
        )}
      </button>
    </li>
  );
}

export function Choices({
  groups,
  onFold,
  onPick,
}: {
  readonly groups: ReadonlyArray<ChoiceGroup>;
  readonly onFold: (id: string, isOpen: boolean) => void;
  readonly onPick: (id: string) => void;
}) {
  return (
    <div className="flex flex-col px-2">
      {groups.map(({ id, name, choices, isFolding, isOpen }) => (
        <section key={id} aria-label={name} className="flex flex-col">
          {isFolding ? (
            <button
              type="button"
              aria-label={name}
              aria-expanded={isOpen}
              onClick={() => onFold(id, !isOpen)}
              className={cn(ROW, 'items-center gap-2', PRESS)}
            >
              <Fold isOpen={isOpen} />
              <span className="min-w-0 flex-1 text-control">{name}</span>
              <span className="text-caption text-muted-foreground tabular-nums">
                {choices.length}
              </span>
            </button>
          ) : (
            <h3 className="px-2 pt-2 pb-1 text-caption text-muted-foreground">
              {name}
            </h3>
          )}
          {isOpen && (
            <ul className="flex flex-col">
              {choices.map((choice) => (
                <Choice
                  key={choice.id}
                  choice={choice}
                  isInFold={isFolding}
                  onPick={() => onPick(choice.id)}
                />
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
