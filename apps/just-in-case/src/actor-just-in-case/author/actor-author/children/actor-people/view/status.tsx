import { Router } from '@kestack/kabuki/routing';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { router } from '../../../../../logic/shared/index.ts';
import type { LocationStatus } from '../logic/shared/index.ts';

export function Status({ status }: { readonly status: LocationStatus }) {
  if (status === null) return null;
  const sharing = status === 'sharing';
  return (
    <Router.Link
      to={router.Author.People()}
      className="mx-2 flex items-center gap-2.5 rounded-md px-3 py-2 text-caption text-muted-foreground transition-colors duration-150 ease-out outline-none hover:bg-foreground/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
    >
      <StatusDot
        tone={sharing ? 'ready' : 'idle'}
        className={sharing ? 'bg-here' : ''}
      />
      {sharing ? 'Sharing your location' : 'Location paused'}
    </Router.Link>
  );
}
