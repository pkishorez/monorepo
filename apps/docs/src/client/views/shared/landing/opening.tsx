import type { ReactNode } from 'react';
import { PlayIcon } from 'lucide-react';
import { Router } from '@kestack/kabuki/react/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import { routes } from '../../../../routes.ts';

export function Opening({
  name,
  title,
  says,
  minutes,
  hasBigPicture,
  children,
}: {
  readonly name: string;
  readonly title: string;
  readonly says: string | undefined;
  readonly minutes: number | undefined;
  readonly hasBigPicture: boolean;
  readonly children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-10">
      <div className="flex flex-col items-start gap-5">
        <h2 className="text-title text-balance @2xl/page:text-display">
          {title}
        </h2>
        {says !== undefined && (
          <p className="text-lede text-pretty text-muted-foreground">{says}</p>
        )}
        {hasBigPicture && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
            <Button
              variant="secondary"
              render={<Router.Link to={routes.Package.BigPicture({ name })} />}
            >
              <PlayIcon aria-hidden fill="currentColor" strokeWidth={0} />
              Watch the big picture
            </Button>
            {minutes !== undefined && (
              <span className="text-label font-normal text-muted-foreground">
                Or read on. It takes {minutes} minutes.
              </span>
            )}
          </div>
        )}
      </div>
      {children}
    </header>
  );
}
