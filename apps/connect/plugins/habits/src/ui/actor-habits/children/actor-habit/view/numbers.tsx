import { daysCount } from '../../../logic/shared/index.ts';

export function Numbers({
  shown,
}: {
  readonly shown: ReadonlyArray<{
    readonly label: string;
    readonly value: number;
  }>;
}) {
  return (
    <dl className="grid grid-cols-3 gap-4">
      {shown.map(({ label, value }) => (
        <div key={label} className="flex flex-col gap-1">
          <dt className="text-caption text-muted-foreground">{label}</dt>
          <dd className="text-screen tabular-nums">
            {value}
            <span className="sr-only"> {daysCount(value)}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
