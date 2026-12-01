import { useState } from 'react';
import { CheckIcon, CopyIcon } from 'lucide-react';
import {
  Button,
  type ButtonFlush,
} from '@kestack/web-platform/ui/components/button';

export function SignedOut() {
  return (
    <section className="flex flex-col gap-3 pt-8">
      <h1 className="text-title">Your Computers, anywhere</h1>
      <p className="max-w-prose text-body text-muted-foreground">
        Reach your own Computers from any device, and use the Plugins they run.
        Sign in from Settings to start.
      </p>
    </section>
  );
}

export function CopyButton({
  text,
  label,
  flush,
  children,
}: {
  readonly text: string;
  readonly label: string;
  readonly flush?: ButtonFlush;
  readonly children?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="quiet"
      size={children === undefined ? 'icon-sm' : 'xs'}
      {...(flush && { flush })}
      aria-label={
        children === undefined ? (copied ? 'Copied' : label) : undefined
      }
      onClick={() =>
        navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        })
      }
    >
      {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
      {children !== undefined && (copied ? 'Copied' : children)}
    </Button>
  );
}
