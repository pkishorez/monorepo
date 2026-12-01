import { useState } from 'react';
import {
  MessageCircleQuestionMarkIcon,
  ShieldQuestionIcon,
} from 'lucide-react';
import type { Item, Reply } from '@kestack/ai-toolkit/projection';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Checkbox,
  CheckboxGroup,
} from '@kestack/web-platform/ui/components/checkbox';
import { Label } from '@kestack/web-platform/ui/components/field';
import { Input, Textarea } from '@kestack/web-platform/ui/components/input';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { Question } from '../../logic/shared/index.ts';

type Answer = {
  readonly choices: ReadonlyArray<string>;
  readonly text: string;
};

const ROW =
  'mx-auto flex w-full max-w-3xl flex-col pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] @3xl/page:px-8';

const isOneTap = (question: Question) => {
  const [only, ...rest] = question.items;
  return (
    only !== undefined &&
    rest.length === 0 &&
    !only.multiple &&
    !only.other &&
    only.choices.length > 0
  );
};

const replyOf = (
  items: ReadonlyArray<Item>,
  answers: Readonly<Record<string, Answer>>,
): NonNullable<Reply> =>
  Object.fromEntries(
    items.map((item) => {
      const answer = answers[item.id] ?? { choices: [], text: '' };
      return [
        item.id,
        {
          choices: [...answer.choices],
          ...(answer.text.trim() === '' ? {} : { text: answer.text }),
        },
      ];
    }),
  );

function Field({
  item,
  asked,
  answer,
  disabled,
  onAnswer,
}: {
  readonly item: Item;
  readonly asked: string;
  readonly answer: Answer;
  readonly disabled: boolean;
  readonly onAnswer: (answer: Answer) => void;
}) {
  const words = item.text === asked ? [item.header] : [item.header, item.text];
  const label = words.filter((word) => word !== undefined).join(' · ');
  return (
    <fieldset className="flex min-w-0 flex-col gap-2" disabled={disabled}>
      {label === '' ? (
        <legend className="sr-only">{item.text}</legend>
      ) : (
        <legend className="pb-2 text-body text-pretty">{label}</legend>
      )}
      {item.choices.length > 0 &&
        (item.multiple ? (
          <CheckboxGroup
            aria-label={item.text}
            value={[...answer.choices]}
            onValueChange={(choices: ReadonlyArray<string>) =>
              onAnswer({ ...answer, choices })
            }
          >
            {item.choices.map((choice) => (
              <Label key={choice.id}>
                <Checkbox value={choice.id} />
                <Words label={choice.label} description={choice.description} />
              </Label>
            ))}
          </CheckboxGroup>
        ) : (
          <RadioGroup
            aria-label={item.text}
            value={answer.choices[0] ?? null}
            onValueChange={(choice: string | null) =>
              onAnswer({ ...answer, choices: choice === null ? [] : [choice] })
            }
          >
            {item.choices.map((choice) => (
              <Label key={choice.id}>
                <Radio value={choice.id} />
                <Words label={choice.label} description={choice.description} />
              </Label>
            ))}
          </RadioGroup>
        ))}
      {(item.other || item.choices.length === 0) &&
        (item.secret ? (
          <Input
            type="password"
            aria-label={item.text}
            value={answer.text}
            onChange={(event) =>
              onAnswer({ ...answer, text: event.target.value })
            }
          />
        ) : (
          <Textarea
            rows={2}
            aria-label={
              item.choices.length === 0 ? item.text : 'In your own words'
            }
            placeholder={
              item.choices.length === 0
                ? 'Your answer'
                : 'Or say it in your own words'
            }
            value={answer.text}
            onChange={(event) =>
              onAnswer({ ...answer, text: event.target.value })
            }
          />
        ))}
    </fieldset>
  );
}

function Words({
  label,
  description,
}: {
  readonly label: string;
  readonly description: string | undefined;
}) {
  return (
    <span className="flex min-w-0 flex-col">
      <span>{label}</span>
      {description !== undefined && (
        <span className="text-caption text-pretty text-muted-foreground">
          {description}
        </span>
      )}
    </span>
  );
}

export function QuestionPanel({
  question,
  answering,
  onAnswer,
}: {
  readonly question: Question;
  readonly answering: boolean;
  readonly onAnswer: (reply: Reply) => void;
}) {
  const [answers, setAnswers] = useState<Readonly<Record<string, Answer>>>({});
  const Icon =
    question.kind === 'approval'
      ? ShieldQuestionIcon
      : MessageCircleQuestionMarkIcon;
  const oneTap = isOneTap(question);
  return (
    <section
      aria-label={
        question.kind === 'approval' ? 'Approval asked' : 'Question asked'
      }
      className="shrink-0 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
    >
      <div className={ROW}>
        <form
          className="flex max-h-[60dvh] flex-col gap-4 overflow-y-auto overscroll-contain rounded-3xl border border-border bg-background p-4 shadow-sm"
          onSubmit={(event) => {
            event.preventDefault();
            onAnswer(replyOf(question.items, answers));
          }}
        >
          <div className="flex items-start gap-2.5">
            <Icon
              aria-hidden
              className="mt-0.5 size-5 shrink-0 text-muted-foreground"
            />
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="text-body font-medium text-pretty">
                {question.title}
              </h2>
              {question.detail !== undefined && (
                <p className="text-caption text-pretty text-muted-foreground">
                  {question.detail}
                </p>
              )}
            </div>
          </div>
          {oneTap ? (
            <div className="flex flex-wrap justify-end gap-2">
              {question.items[0]!.choices.map((choice, at, all) => (
                <Button
                  key={choice.id}
                  type="button"
                  variant={at === 0 ? 'primary' : 'secondary'}
                  disabled={answering}
                  className={
                    at === all.length - 1 && at > 0 ? 'order-first me-auto' : ''
                  }
                  onClick={() =>
                    onAnswer({
                      [question.items[0]!.id]: { choices: [choice.id] },
                    })
                  }
                >
                  {choice.label}
                </Button>
              ))}
            </div>
          ) : (
            <>
              {question.items.map((item) => (
                <Field
                  key={item.id}
                  item={item}
                  asked={question.title}
                  disabled={answering}
                  answer={answers[item.id] ?? { choices: [], text: '' }}
                  onAnswer={(answer) =>
                    setAnswers((before) => ({ ...before, [item.id]: answer }))
                  }
                />
              ))}
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={answering}
                  onClick={() => onAnswer(null)}
                  className="me-auto"
                >
                  Skip
                </Button>
                <Button type="submit" disabled={answering}>
                  {answering && <Spinner label="Answering" />}
                  Answer
                </Button>
              </div>
            </>
          )}
        </form>
      </div>
    </section>
  );
}
