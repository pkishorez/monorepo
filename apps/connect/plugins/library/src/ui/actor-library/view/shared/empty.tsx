import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';

export function Nothing({
  title,
  text,
}: {
  readonly title: string;
  readonly text: string;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1 px-8 py-16 text-center">
      <p className="text-lede font-medium text-balance">{title}</p>
      <p className="max-w-72 text-body text-pretty text-muted-foreground">
        {text}
      </p>
    </div>
  );
}

export function Waiting() {
  return (
    <div aria-busy className="flex flex-col gap-3 py-2">
      {[0.9, 0.7, 0.8, 0.5].map((width) => (
        <Skeleton
          key={width}
          className="h-4 rounded-full"
          style={{ width: percentWide(width) }}
        />
      ))}
    </div>
  );
}

const percentWide = (share: number) => `${share * 100}%`;
