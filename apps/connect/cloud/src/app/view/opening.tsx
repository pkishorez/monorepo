import { Spinner } from '@kestack/web-platform/ui/components/spinner';

export function Opening({ online }: { readonly online: boolean }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6">
      <Spinner aria-label="Opening Connect" />
      {!online && (
        <p className="max-w-xs text-center text-caption text-pretty text-muted-foreground">
          You’re offline. Connect opens once you’re back online.
        </p>
      )}
    </main>
  );
}
