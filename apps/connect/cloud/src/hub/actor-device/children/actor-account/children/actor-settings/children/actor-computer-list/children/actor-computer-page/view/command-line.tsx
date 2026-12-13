import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';

export function CommandLine({
  command,
  label,
}: {
  readonly command: string;
  readonly label: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-muted py-1 pr-1 pl-3">
      <code className="flex min-w-0 flex-1 gap-2 overflow-x-auto font-mono text-label whitespace-nowrap [scrollbar-width:none]">
        <span aria-hidden className="text-muted-foreground select-none">
          $
        </span>
        {command}
      </code>
      <CopyButton text={command} label={label} />
    </div>
  );
}
