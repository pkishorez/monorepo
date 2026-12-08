import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { JustInCaseShape } from '../logic/shared/index.ts';
import { Header } from './shared/index.ts';

type BodyProps = ViewPropsOf<typeof JustInCaseShape> & {
  readonly author: ReactNode;
  readonly envelope: ReactNode;
};

function NotFound() {
  return (
    <div className="flex flex-col gap-6">
      <Header />
      <div className="flex flex-col gap-2">
        <h1 className="font-letter text-title">Nothing is kept here</h1>
        <p className="text-body text-muted-foreground">
          This address doesn’t lead to a page or a letter.{' '}
          <a className="underline underline-offset-4" href="/">
            Go to Just in Case
          </a>
          .
        </p>
      </div>
    </div>
  );
}

export function Body({ author, envelope }: BodyProps) {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <main className="mx-auto flex w-full max-w-2xl flex-col px-4 pt-6 pb-16 sm:px-8 sm:pt-10">
        {author ?? envelope ?? <NotFound />}
      </main>
    </div>
  );
}
