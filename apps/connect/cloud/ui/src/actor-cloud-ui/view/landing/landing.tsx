import type { ReactNode } from 'react';
import { createTheme } from '@kestack/web-platform/theme';
import { ThemePicker } from '@kestack/web-platform/ui/blocks/theme-picker';
import { Globe } from './globe/index.ts';

const { useTheme } = createTheme({ defaultTheme: 'dark' });

export function Landing({
  problem,
  action,
}: {
  readonly problem: string | null;
  readonly action: ReactNode;
}) {
  const { theme, setTheme } = useTheme();
  return (
    <main className="relative flex h-full flex-col bg-radial-[140%_75%_at_50%_0%] from-foreground/12 via-foreground/4 to-transparent pb-[max(env(safe-area-inset-bottom),1.5rem)]">
      <ThemePicker
        value={theme}
        onValueChange={setTheme}
        className="absolute top-[max(env(safe-area-inset-top),0.5rem)] right-2 z-10"
      />
      <Globe className="isolate min-h-0 flex-1" />
      <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-6 pt-2 md:items-center md:pb-10 md:text-center">
        <div className="flex flex-col gap-2">
          <h1 className="text-[2rem] leading-[1.1] font-semibold tracking-tight text-balance">
            Your Computers, from anywhere
          </h1>
          {problem === null ? (
            <p className="min-h-[2lh] text-body text-pretty text-muted-foreground">
              Run your Apps on your own Computers, and open them on any device.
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
        <div className="grid h-13 w-full max-w-100 items-center">{action}</div>
      </div>
    </main>
  );
}
