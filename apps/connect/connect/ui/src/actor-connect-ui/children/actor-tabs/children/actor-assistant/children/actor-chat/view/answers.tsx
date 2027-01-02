import { CheckIcon } from 'lucide-react';
import { RowSaving } from '../../../../../view/shared/index.ts';
import { answersTo } from '../shared/index.ts';
import type { QuestionItem } from '../shared/index.ts';

export function Answers({
  item: { question, status, reply = null },
  notSent,
  about,
}: {
  readonly item: QuestionItem;
  readonly notSent: string | null;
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
      {notSent === null ? (
        <RowSaving about={about} />
      ) : (
        <p className="text-label text-pretty text-muted-foreground">
          Not sent. {notSent}
        </p>
      )}
    </div>
  );
}
