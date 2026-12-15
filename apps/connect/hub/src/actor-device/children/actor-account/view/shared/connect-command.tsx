import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';

const CONNECT_COMMAND =
  import.meta.env.VITE_CONNECT_COMMAND ?? 'npx @kestack/connect@latest';

export function ConnectCommand() {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-muted py-1.5 pr-1.5 pl-4">
      <code className="flex min-w-0 flex-1 gap-2 overflow-x-auto font-mono text-[15px] leading-6 whitespace-nowrap [scrollbar-width:none]">
        <span aria-hidden className="text-muted-foreground select-none">
          $
        </span>
        {CONNECT_COMMAND}
      </code>
      <CopyButton text={CONNECT_COMMAND} label="Copy the command" />
    </div>
  );
}
