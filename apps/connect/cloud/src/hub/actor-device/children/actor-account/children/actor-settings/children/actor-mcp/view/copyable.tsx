import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';

export function Copyable({
  text,
  label,
}: {
  readonly text: string;
  readonly label: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-muted py-1.5 pr-1.5 pl-4">
      <code className="min-w-0 flex-1 overflow-x-auto font-mono text-[13px] leading-6 whitespace-nowrap select-all [scrollbar-width:none]">
        {text}
      </code>
      <CopyButton text={text} label={label} />
    </div>
  );
}
