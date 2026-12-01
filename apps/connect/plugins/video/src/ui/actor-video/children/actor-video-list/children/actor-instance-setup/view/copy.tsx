import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';

export function CommandBlock({ text }: { readonly text: string }) {
  return (
    <div className="flex items-start gap-1 rounded-xl bg-background py-0.5 pr-0.5 pl-3 ring-1 ring-failed-border ring-inset">
      <code className="min-w-0 flex-1 py-2.5 font-mono text-[12px] leading-[18px] break-words whitespace-pre-wrap select-text">
        {text}
      </code>
      <CopyButton text={text} label="Copy the command" />
    </div>
  );
}

export function Inline({ text }: { readonly text: string }) {
  return (
    <>
      {text.split('`').map((part, at) =>
        at % 2 === 1 ? (
          <code key={at} className="font-mono text-[0.92em]">
            {part}
          </code>
        ) : (
          part
        ),
      )}
    </>
  );
}
