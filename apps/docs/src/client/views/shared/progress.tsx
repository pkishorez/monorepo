import { Router } from '@kestack/kabuki/react/routing';

export function Progress() {
  const { navigating } = Router.useRouter();
  return (
    <div
      data-testid="pending"
      data-pending={navigating || undefined}
      aria-hidden
      className={`fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-foreground transition-[transform,opacity] ${
        navigating
          ? 'scale-x-75 opacity-100 duration-[2s] ease-out'
          : 'scale-x-100 opacity-0 duration-200'
      }`}
    />
  );
}
