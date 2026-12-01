import { useEffect, useState } from 'react';
import { CheckIcon, CopyIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';

const SHOWN = 1500;

export function CommandBlock({ text }: { readonly text: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), SHOWN);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = () =>
    navigator.clipboard?.writeText(text).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  return (
    <div className="flex items-start gap-1 rounded-xl bg-background py-0.5 pr-0.5 pl-3 ring-1 ring-failed-border ring-inset">
      <code className="min-w-0 flex-1 py-2.5 font-mono text-[12px] leading-[18px] break-words whitespace-pre-wrap select-text">
        {text}
      </code>
      <Button
        variant="quiet"
        size="icon-sm"
        aria-label={copied ? 'Copied' : 'Copy the command'}
        onClick={copy}
      >
        {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
      </Button>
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
