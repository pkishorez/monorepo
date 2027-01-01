import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';

export function Todo({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="mt-3 flex flex-col gap-3 rounded-card bg-card p-4 text-label text-pretty text-muted-foreground ring-(length:--hairline) ring-border"
    >
      <h2 className="text-control font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export function Act({
  name,
  isOff,
  isQuiet = false,
  onPress,
}: {
  readonly name: string;
  readonly isOff: boolean;
  readonly isQuiet?: boolean;
  readonly onPress: () => void;
}) {
  return (
    <Button
      size="sm"
      variant={isQuiet ? 'secondary' : 'primary'}
      className="self-start"
      disabled={isOff}
      onClick={onPress}
    >
      {name}
    </Button>
  );
}

export function Busy({
  line,
  onStop,
}: {
  readonly line: string;
  readonly onStop?: () => void;
}) {
  return (
    <div className="flex min-h-11 items-center gap-2">
      <Spinner />
      <p role="status" className="flex-1">
        {line}
      </p>
      {onStop !== undefined && (
        <Button variant="quiet" size="sm" flush="end" onClick={onStop}>
          Cancel
        </Button>
      )}
    </div>
  );
}

export function Trouble({ children }: { readonly children: string }) {
  return (
    <p role="alert" className="wrap-anywhere text-destructive">
      {children}
    </p>
  );
}
