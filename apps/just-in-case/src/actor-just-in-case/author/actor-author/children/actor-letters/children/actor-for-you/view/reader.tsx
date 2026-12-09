import type { ReactNode } from 'react';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  dayOf,
  momentOf,
  Seal,
} from '../../../../../../../view/shared/index.ts';
import type { Shared } from '../logic/shared/index.ts';

function Said({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex max-w-prose flex-col gap-3 pt-6 text-body text-muted-foreground">
      {children}
    </div>
  );
}

function Letter({ shared: { name, letter } }: { readonly shared: Shared }) {
  if (letter._tag === 'Sealed')
    return (
      <section className="flex flex-col items-start gap-6 pt-6">
        <Seal size="lg" />
        <p className="max-w-prose text-body text-muted-foreground">
          {name} sealed this letter again, until{' '}
          <time
            dateTime={new Date(letter.opensAt).toISOString()}
            className="text-foreground"
          >
            {momentOf(letter.opensAt)}
          </time>
          . It opens here then.
        </p>
      </section>
    );
  return (
    <article className="flex max-w-prose flex-col gap-6 pt-4 pb-16 font-letter text-lede text-pretty">
      <p>{letter.to},</p>
      <Markdown breaks className="font-letter text-lede">
        {letter.body}
      </Markdown>
      <p>{name}</p>
    </article>
  );
}

export function Reader({
  shared,
  onClose,
}: {
  readonly shared: Shared | null;
  readonly onClose: () => void;
}) {
  return (
    <Page
      header={
        <Header>
          <HeaderTitle
            subtitle={
              shared?.letter._tag === 'Opened'
                ? `Opened ${dayOf(shared.letter.opensAt)}`
                : undefined
            }
          >
            {shared === null ? 'Letter' : `From ${shared.name}`}
          </HeaderTitle>
          <HeaderActions className="pr-1 md:pr-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          </HeaderActions>
        </Header>
      }
    >
      {shared === null ? (
        <Said>
          <p>This letter isn’t shared with you anymore.</p>
        </Said>
      ) : (
        <Letter shared={shared} />
      )}
    </Page>
  );
}
