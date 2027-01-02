import { useId } from 'react';
import type { ReactNode } from 'react';
import { CheckboxRow } from '@kestack/web-platform/ui/components/checkbox';
import {
  RadioGroup,
  RadioRow,
} from '@kestack/web-platform/ui/components/radio-group';
import type { QuestionNow } from '../shared/index.ts';

type Page = QuestionNow['pages'][number];

const ROW_CLASS =
  'min-h-13 rounded-control px-2 py-1.5 transition-colors duration-150 has-data-checked:bg-foreground/8';

export function Question({
  page: { item, picks },
  detail,
  isOff,
  ownWords,
  onPick,
}: {
  readonly page: Page;
  readonly detail: string | null;
  readonly isOff: boolean;
  readonly ownWords: ReactNode;
  readonly onPick: (choiceId: string) => void;
}) {
  const label = useId();
  const { text, choices, multiple } = item;
  return (
    <div className="px-3 pb-1">
      {detail !== null && (
        <p className="px-2 pb-1.5 text-label text-pretty wrap-anywhere text-muted-foreground">
          {detail}
        </p>
      )}
      <p
        id={label}
        className="px-2 pb-1.5 text-control font-semibold text-pretty wrap-anywhere"
      >
        {text}
        {multiple && (
          <span className="text-label font-normal text-muted-foreground">
            {' '}
            Pick any
          </span>
        )}
      </p>
      {multiple ? (
        <div role="group" aria-labelledby={label}>
          {choices.map(({ id, label: name, description }) => (
            <CheckboxRow
              key={id}
              className={ROW_CLASS}
              title={name}
              caption={description}
              disabled={isOff}
              checked={picks.choices.includes(id)}
              onCheckedChange={() => onPick(id)}
            />
          ))}
        </div>
      ) : (
        choices.length > 0 && (
          <RadioGroup
            aria-labelledby={label}
            className="gap-0 pointer-fine:gap-0"
            disabled={isOff}
            value={picks.choices[0] ?? ''}
            onValueChange={(id) => onPick(`${id}`)}
          >
            {choices.map(({ id, label: name, description }) => (
              <RadioRow
                key={id}
                className={ROW_CLASS}
                value={id}
                title={name}
                caption={description}
                disabled={isOff}
              />
            ))}
          </RadioGroup>
        )
      )}
      {ownWords}
    </div>
  );
}
