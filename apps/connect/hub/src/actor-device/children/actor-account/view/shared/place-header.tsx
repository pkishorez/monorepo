import { ChevronLeftIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';

export const COLUMN_CLASS =
  'mx-auto w-full max-w-3xl pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] @3xl/page:px-8';

interface PlaceHeaderProps {
  readonly title: string;
  readonly heading?: 'h1' | 'h2';
  readonly back?: { readonly label: string; readonly onBack: () => void };
  readonly line?: ReactNode;
  readonly action?: ReactNode;
}

export function PlaceHeader({
  title,
  heading: Heading = 'h1',
  back,
  line,
  action,
}: PlaceHeaderProps) {
  return (
    <header className="shrink-0 bg-background pt-[env(safe-area-inset-top)]">
      <div className={cn(COLUMN_CLASS, back === undefined ? 'pt-6' : 'pt-2')}>
        {back !== undefined && (
          <div className="flex h-11 items-center justify-between">
            <Button
              variant="ghost"
              flush="start"
              onClick={back.onBack}
              aria-label={`Back to ${back.label}`}
            >
              <ChevronLeftIcon aria-hidden />
              {back.label}
            </Button>
            {action}
          </div>
        )}
        <div className="pb-2">
          <Heading className="truncate text-screen">{title}</Heading>
          {line !== undefined && (
            <div className="text-caption text-muted-foreground">{line}</div>
          )}
        </div>
      </div>
    </header>
  );
}
