import type { ReactNode, RefObject } from 'react';
import { createTheme } from '@kestack/web-platform/theme';
import { ThemePicker } from '@kestack/web-platform/ui/blocks/theme-picker';
import { cn } from '@kestack/web-platform/ui/foundations';
import { Globe } from './globe/index.ts';

const { useTheme } = createTheme({ defaultTheme: 'dark' });

const LEAVES = 'transition-opacity duration-150 ease-out';

const ENTERS =
  'transition-[opacity,translate] duration-250 ease-out starting:translate-y-3 starting:opacity-0 motion-reduce:starting:translate-y-0';

export function Landing({
  phone,
  problem,
  action,
  part,
  opening,
  isLeaving,
}: {
  readonly phone: RefObject<HTMLDivElement | null>;
  readonly problem: string | null;
  readonly action: ReactNode;
  readonly part: number | null | undefined;
  readonly opening: ReactNode;
  readonly isLeaving: boolean;
}) {
  const { theme, setTheme } = useTheme();
  const isOpening = part !== undefined;
  return (
    <main className="absolute inset-0 isolate flex flex-col bg-background bg-radial-[140%_75%_at_50%_0%] from-foreground/12 via-foreground/4 to-transparent pb-[max(env(safe-area-inset-bottom),1.5rem)]">
      <ThemePicker
        value={theme}
        onValueChange={setTheme}
        className={cn(
          LEAVES,
          'absolute top-[max(env(safe-area-inset-top),0.5rem)] right-2 z-10',
          isLeaving && 'opacity-0',
        )}
      />
      <Globe phone={phone} part={part} className="isolate min-h-0 flex-1" />
      <div className="mx-auto grid w-full max-w-md px-6 pt-2 *:[grid-area:1/1] md:pb-10">
        <div
          inert={isOpening}
          className={cn(
            'flex flex-col gap-6 transition-[opacity,translate] duration-150 ease-out md:items-center md:text-center',
            isOpening && '-translate-y-2 opacity-0 motion-reduce:translate-y-0',
          )}
        >
          <div className="flex flex-col gap-2">
            <h1 className="text-[2rem] leading-[1.1] font-semibold tracking-tight text-balance">
              Your Computers, from anywhere
            </h1>
            {problem === null ? (
              <p className="min-h-[2lh] text-body text-pretty text-muted-foreground">
                Run your Apps on your own Computers, and open them on any
                device.
              </p>
            ) : (
              <p
                role="alert"
                className="min-h-[2lh] text-body text-pretty text-destructive"
              >
                {problem}
              </p>
            )}
          </div>
          <div className="h-13 w-full max-w-100">
            {action !== null && (
              <div className={cn(ENTERS, 'grid h-full items-center')}>
                {action}
              </div>
            )}
          </div>
        </div>
        {isOpening && (
          <div className={cn(ENTERS, 'pt-3 delay-150')}>
            <div className={cn(LEAVES, isLeaving && 'opacity-0')}>
              {opening}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
