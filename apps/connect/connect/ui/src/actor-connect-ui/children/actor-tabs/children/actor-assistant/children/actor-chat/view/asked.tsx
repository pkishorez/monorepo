import { useId } from 'react';
import type { Reply } from '@kestack/ai-toolkit/projection';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import type { QuestionItem } from '../shared/index.ts';

type Item = QuestionItem['question']['items'][number];

export type Picked = NonNullable<Reply>;

type Picks = Picked[string];

const NOTHING: Picks = { choices: [] };

const isAnswered = ({ choices, text = '' }: Picks) =>
  choices.length > 0 || text.trim() !== '';

const wordsOf = ({ id, choices, secret }: Item, reply: Reply) => {
  const { choices: picked, text = '' } = reply?.[id] ?? NOTHING;
  if (secret) return picked.length + text.length === 0 ? '' : '••••';
  return [
    ...picked.map((one) => choices.find(({ id }) => id === one)?.label ?? one),
    ...(text === '' ? [] : [text]),
  ].join(', ');
};

export function Asked({
  item: { question, status, reply },
  isOff,
  picked,
  onPick,
  onAnswer,
}: {
  readonly item: QuestionItem;
  readonly isOff: boolean;
  readonly picked: Picked;
  readonly onPick: (picked: Picked) => void;
  readonly onAnswer: (reply: Reply) => void;
}) {
  const { items, title, detail } = question;
  if (status !== 'open')
    return (
      <div className="flex flex-col gap-1 text-label text-pretty">
        {items.map((item) => (
          <p key={item.id}>
            <span className="text-muted-foreground">{item.text} </span>
            <span>
              {status === 'expired'
                ? 'Not answered'
                : wordsOf(item, reply ?? null) || 'Skipped'}
            </span>
          </p>
        ))}
      </div>
    );
  return (
    <form
      aria-label={title}
      className="flex flex-col gap-4 rounded-card p-4 ring-(length:--hairline) ring-border"
      onSubmit={(event) => {
        event.preventDefault();
        onAnswer(picked);
      }}
    >
      {detail !== undefined && (
        <p className="text-label text-pretty wrap-anywhere text-muted-foreground">
          {detail}
        </p>
      )}
      {items.map((item) => (
        <OneAsked
          key={item.id}
          item={item}
          isOff={isOff}
          picks={picked[item.id] ?? NOTHING}
          onPick={(picks) => onPick({ ...picked, [item.id]: picks })}
        />
      ))}
      <div className="flex gap-2">
        <Button
          type="submit"
          disabled={
            isOff || !items.every(({ id }) => isAnswered(picked[id] ?? NOTHING))
          }
        >
          Answer
        </Button>
        <Button
          type="button"
          variant="quiet"
          disabled={isOff}
          onClick={() => onAnswer(null)}
        >
          Skip
        </Button>
      </div>
    </form>
  );
}

const CHOICE_CLASS =
  'flex min-h-11 cursor-pointer items-center gap-3 text-control select-none';

function OneAsked({
  item: { text, choices, multiple, other, secret },
  isOff,
  picks,
  onPick,
}: {
  readonly item: Item;
  readonly isOff: boolean;
  readonly picks: Picks;
  readonly onPick: (picks: Picks) => void;
}) {
  const label = useId();
  const rows = choices.map(({ id, label: name, description }) => ({
    id,
    words: (
      <span className="flex min-w-0 flex-col py-1">
        <span>{name}</span>
        {description !== undefined && (
          <span className="text-caption text-pretty text-muted-foreground">
            {description}
          </span>
        )}
      </span>
    ),
  }));
  return (
    <div className="flex flex-col gap-1">
      <p id={label} className="text-control font-medium text-pretty">
        {text}
      </p>
      {multiple ? (
        <div role="group" aria-labelledby={label}>
          {rows.map(({ id, words }) => (
            <label key={id} className={CHOICE_CLASS}>
              <Checkbox
                disabled={isOff}
                checked={picks.choices.includes(id)}
                onCheckedChange={(checked) =>
                  onPick({
                    ...picks,
                    choices: [
                      ...picks.choices.filter((one) => one !== id),
                      ...(checked === true ? [id] : []),
                    ],
                  })
                }
              />
              {words}
            </label>
          ))}
        </div>
      ) : (
        rows.length > 0 && (
          <RadioGroup
            aria-labelledby={label}
            className="gap-0 pointer-fine:gap-0"
            disabled={isOff}
            value={picks.choices[0] ?? ''}
            onValueChange={(id) => onPick({ choices: [`${id}`] })}
          >
            {rows.map(({ id, words }) => (
              <label key={id} className={CHOICE_CLASS}>
                <Radio value={id} />
                {words}
              </label>
            ))}
          </RadioGroup>
        )
      )}
      {(other || rows.length === 0) && (
        <Input
          aria-label={rows.length === 0 ? text : 'Something else'}
          placeholder={rows.length === 0 ? undefined : 'Something else'}
          type={secret ? 'password' : 'text'}
          autoComplete="off"
          disabled={isOff}
          value={picks.text ?? ''}
          onChange={(event) =>
            onPick({
              choices: multiple ? picks.choices : [],
              text: event.currentTarget.value,
            })
          }
        />
      )}
    </div>
  );
}
