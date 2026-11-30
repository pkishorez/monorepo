import type { ReactNode } from 'react';
import { Router, useRouter } from '@kestack/kabuki/routing';
import {
  Stack,
  StackBack,
  StackScreen,
} from '@kestack/web-platform/ui/blocks/stack';
import type { StackMove } from '@kestack/web-platform/ui/blocks/stack';
import { router } from '../logic/shared/index.ts';

const moveOf = (how: string): StackMove =>
  how === 'push' || how === 'forward'
    ? 'push'
    : how === 'back'
      ? 'back'
      : 'none';

export function Body({
  top,
  below,
  notFound,
}: {
  readonly top: ReactNode;
  readonly below: ReactNode;
  readonly notFound: string | null;
}) {
  const { entries, at, move, back } = useRouter();
  return (
    <Stack
      screen={entries[at]?.key ?? ''}
      move={moveOf(move.how)}
      below={below}
      onBack={back}
    >
      {notFound === null ? top : <NotFound path={notFound} />}
    </Stack>
  );
}

function NotFound({ path }: { readonly path: string }) {
  return (
    <StackScreen start={<StackBack>Connect</StackBack>} title="Not found">
      <p className="pt-2 text-body text-muted-foreground">
        Nothing at <code className="font-mono">{path}</code>.{' '}
        <Router.Link
          to={router.Home()}
          className="text-foreground underline underline-offset-4"
        >
          Go home
        </Router.Link>
      </p>
    </StackScreen>
  );
}
