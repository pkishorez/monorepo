import { CheckIcon } from 'lucide-react';
import type { Reply } from '@kestack/ai-toolkit/projection';
import { SavingMark } from '../../../../../view/shared/index.ts';
import type { QuestionItem } from '../shared/index.ts';

type Item = QuestionItem['question']['items'][number];

const HIDDEN = '••••';

interface Answer {
  readonly label: string;
  readonly more?: string | undefined;
}

const answersTo = (
  { id, choices, secret }: Item,
  reply: Reply,
): ReadonlyArray<Answer> => {
  const { choices: picked = [], text = '' } = reply?.[id] ?? {};
  if (secret)
    return picked.length + text.length === 0 ? [] : [{ label: HIDDEN }];
  return [
    ...picked.map((one) => {
      const choice = choices.find((each) => each.id === one);
      return { label: choice?.label ?? one, more: choice?.description };
    }),
    ...(text === '' ? [] : [{ label: text }]),
  ];
};

export function Answers({
  item: { question, status, reply = null },
  about,
}: {
  readonly item: QuestionItem;
  readonly about: string;
}) {
  const { items, title } = question;
  return (
    <div className="flex flex-col items-start gap-1">
      <dl
        aria-label={title}
        className="w-full divide-y-(length:--hairline) divide-border rounded-card bg-card px-4 ring-(length:--hairline) ring-border"
      >
        {items.map((item) => {
          const answers = answersTo(item, reply);
          return (
            <div key={item.id} className="flex flex-col gap-1 py-3">
              <dt className="text-label text-pretty wrap-anywhere text-muted-foreground">
                {item.text}
              </dt>
              {answers.length === 0 && (
                <dd className="text-control text-muted-foreground">
                  {status === 'expired' ? 'Not answered' : 'Skipped'}
                </dd>
              )}
              {answers.map(({ label, more }) => (
                <dd key={label} className="flex gap-2.5">
                  <CheckIcon
                    aria-hidden
                    className="mt-1 size-4 shrink-0 stroke-[2.5]"
                  />
                  <span className="min-w-0">
                    <span className="block text-control font-medium wrap-anywhere">
                      {label}
                    </span>
                    {more !== undefined && more !== '' && (
                      <span className="block text-label text-pretty text-muted-foreground">
                        {more}
                      </span>
                    )}
                  </span>
                </dd>
              ))}
            </div>
          );
        })}
      </dl>
      <SavingMark about={about} name={title} />
    </div>
  );
}
