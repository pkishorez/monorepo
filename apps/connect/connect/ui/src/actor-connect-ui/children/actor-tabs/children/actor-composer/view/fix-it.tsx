import { Pressable } from '@kestack/web-platform/ui/components/button';

export function FixIt({
  why,
  fix,
  onFix,
}: {
  readonly why: string;
  readonly fix: string;
  readonly onFix: () => void;
}) {
  return (
    <>
      {why}{' '}
      <Pressable
        className="relative rounded-inset font-medium text-foreground underline underline-offset-2 before:absolute before:-inset-x-2 before:-inset-y-3"
        onClick={onFix}
      >
        {fix}
      </Pressable>
    </>
  );
}
