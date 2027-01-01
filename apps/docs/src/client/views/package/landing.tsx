import type { ReactNode } from 'react';
import { ArrowRightIcon } from 'lucide-react';
import { Router } from '@kestack/kabuki/react/routing';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Button } from '@kestack/web-platform/ui/components/button';
import { routes } from '../../../routes.ts';
import { MenuButton } from '../shared/menu/index.ts';
import type { Package } from '../shared/packages/index.ts';
import { hasBigPicture } from './big-pictures.ts';

function Part({
  name,
  about,
  children,
}: {
  readonly name: string;
  readonly about: string;
  readonly children: ReactNode;
}) {
  return (
    <li className="flex min-h-44 flex-col gap-1 rounded-card bg-card p-5 ring-1 ring-border">
      <h3 className="text-lede font-semibold">{name}</h3>
      <p className="text-control text-muted-foreground">{about}</p>
      <div className="mt-auto flex min-h-11 items-center">{children}</div>
    </li>
  );
}

const Later = () => (
  <span className="text-control text-muted-foreground">Not made yet</span>
);

export function Landing({
  shown: { name, about },
}: {
  readonly shown: Package;
}) {
  return (
    <Page
      contentClassName="max-w-5xl"
      header={
        <Header>
          <MenuButton />
          <HeaderTitle className="md:pl-6">{name}</HeaderTitle>
        </Header>
      }
    >
      <p className="mx-auto max-w-2xl px-2 py-16 text-center font-loud text-[2.25rem] leading-[1.1] text-balance @2xl/page:py-24 @2xl/page:text-[3.5rem]">
        {about}
      </p>
      <h2 className="pb-4 text-screen">Start here</h2>
      <ul className="grid gap-4 @2xl/page:grid-cols-3">
        <Part name="Big picture" about="The whole idea, told in pictures.">
          {hasBigPicture(name) ? (
            <Button
              render={<Router.Link to={routes.Package.BigPicture({ name })} />}
            >
              Open
              <ArrowRightIcon aria-hidden />
            </Button>
          ) : (
            <Later />
          )}
        </Part>
        <Part name="The workflow" about="How you work with it, step by step.">
          <Later />
        </Part>
        <Part name="Explainers" about="How one thing works, a question each.">
          <Later />
        </Part>
      </ul>
    </Page>
  );
}
