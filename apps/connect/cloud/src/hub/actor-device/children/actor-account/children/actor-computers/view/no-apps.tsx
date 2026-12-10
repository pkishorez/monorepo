import { cn } from '@kestack/web-platform/ui/foundations';

export function NoApps({ className }: { readonly className?: string }) {
  return (
    <p className={cn('text-body text-pretty text-muted-foreground', className)}>
      No apps yet. Add one with{' '}
      <code className="font-mono text-foreground">ke-connect add</code>.
    </p>
  );
}
