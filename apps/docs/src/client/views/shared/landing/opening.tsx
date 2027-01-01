import type { ReactNode } from 'react';
import { PlayIcon } from 'lucide-react';
import { Router } from '@kestack/kabuki/react/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { routes } from '../../../../routes.ts';
import { Rise } from './rise.tsx';

export function Opening({
  name,
  title,
  says,
  install,
  hasBigPicture,
  children,
}: {
  readonly name: string;
  readonly title: string;
  readonly says?: string;
  readonly install?: string;
  readonly hasBigPicture: boolean;
  readonly children?: ReactNode;
}) {
  return (
    <section className="flex flex-col items-center gap-12">
      <Rise className="flex flex-col items-center gap-5 text-center">
        <h2 className="max-w-2xl text-title text-balance @2xl/page:text-display">
          {title}
        </h2>
        {says !== undefined && (
          <p className="max-w-xl text-lede text-balance text-muted-foreground">
            {says}
          </p>
        )}
        <div className="flex flex-col items-center gap-3 pt-3 @2xl/page:flex-row">
          {hasBigPicture && (
            <Button
              render={<Router.Link to={routes.Package.BigPicture({ name })} />}
            >
              <PlayIcon aria-hidden fill="currentColor" strokeWidth={0} />
              See how it works
            </Button>
          )}
          {install !== undefined && (
            <div className="flex items-center gap-1 rounded-control bg-foreground/5 pl-3">
              <code className="font-mono text-caption">{install}</code>
              <CopyButton text={install} label="Copy the command" />
            </div>
          )}
        </div>
      </Rise>
      {children !== undefined && (
        <Rise after={0.15} className="w-full">
          {children}
        </Rise>
      )}
    </section>
  );
}
