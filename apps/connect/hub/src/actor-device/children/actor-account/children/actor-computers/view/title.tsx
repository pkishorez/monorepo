const TITLE_TEXT =
  'truncate text-[1.625rem]/8 font-semibold tracking-[-0.015em]';

const LINE = 'h-5 text-caption/5 tabular-nums text-muted-foreground';

export function Title({
  title,
  line,
}: {
  readonly title: string;
  readonly line: string | null;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col pl-3">
      <h1 className={TITLE_TEXT}>{title}</h1>
      <p className={LINE}>{line}</p>
    </div>
  );
}
