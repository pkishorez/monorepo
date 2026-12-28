import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';

export function Command({ children }: { readonly children: string }) {
  return (
    <div className="flex items-center gap-2 rounded-card bg-muted py-1.5 pr-1.5 pl-4">
      <code className="min-w-0 flex-1 overflow-x-auto font-mono text-label whitespace-nowrap [scrollbar-width:none]">
        {children}
      </code>
      <CopyButton text={children} label="Copy the command" variant="surface">
        Copy
      </CopyButton>
    </div>
  );
}
