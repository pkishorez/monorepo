import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { JustInCaseShape } from '../logic/shared/index.ts';
import { Paper } from './shared/index.ts';

type BodyProps = ViewPropsOf<typeof JustInCaseShape> & {
  readonly author: ReactNode;
  readonly envelope: ReactNode;
  readonly profile: ReactNode;
};

function NotFound() {
  return (
    <Paper>
      <div className="flex flex-col gap-3">
        <h1 className="font-letter text-title text-balance">
          Nothing is kept here
        </h1>
        <p className="text-body text-muted-foreground">
          This address doesn’t lead to a page or a letter.{' '}
          <a className="text-foreground underline underline-offset-4" href="/">
            Go to Just in Case
          </a>
          .
        </p>
      </div>
    </Paper>
  );
}

export function Body({ author, envelope, profile }: BodyProps) {
  return author ?? envelope ?? profile ?? <NotFound />;
}
