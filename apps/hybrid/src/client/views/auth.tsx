import { View } from '@kestack/kabuki/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { LogInIcon, LogOutIcon, ServerIcon, UserRoundIcon } from 'lucide-react';
import { Pages, type SeenShown } from '../../pages/index.ts';
import { DOCS } from './shared/docs/index.ts';
import { Card, Feature, Section } from './shared/index.ts';

const said = (seen: SeenShown) =>
  seen._tag === 'Asking'
    ? 'Asking…'
    : seen._tag === 'Failed'
      ? `Couldn't ask. ${seen.why}`
      : seen.person === null
        ? 'Nobody: the call carried no sign-in'
        : `${seen.person.name} · ${seen.person.email}`;

export const AuthView = View.make(Pages.AuthLive, ({ root, model, send }) => (
  <Feature
    title="Sign-in"
    subtitle="The same sign-in on the web and in every app, and every call to the API carries it."
    doc={DOCS.signIn}
  >
    <div {...root} className="space-y-8">
      <Section title="This page">
        <Card className="flex flex-wrap items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
            <UserRoundIcon aria-hidden className="size-5" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-control font-medium">
              {model.checking
                ? 'Checking…'
                : model.person === null
                  ? 'Signed out'
                  : `${model.person.name} · ${model.person.email}`}
            </p>
          </div>
          {model.person === null ? (
            <Button
              disabled={model.checking}
              onClick={() => send({ _tag: 'SignInPressed' })}
            >
              <LogInIcon aria-hidden /> Sign in
            </Button>
          ) : (
            <Button
              variant="secondary"
              onClick={() => send({ _tag: 'SignOutPressed' })}
            >
              <LogOutIcon aria-hidden /> Sign out
            </Button>
          )}
        </Card>
      </Section>
      <Section title="What the API sees">
        <Card className="flex flex-wrap items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
            <ServerIcon aria-hidden className="size-5" strokeWidth={1.75} />
          </span>
          <p
            role="status"
            className={cn(
              'min-w-0 flex-1 truncate text-control',
              model.seen._tag === 'Failed' && 'text-destructive',
            )}
          >
            {said(model.seen)}
          </p>
          <Button
            variant="secondary"
            disabled={model.seen._tag === 'Asking'}
            onClick={() => send({ _tag: 'AskPressed' })}
          >
            Ask again
          </Button>
        </Card>
      </Section>
    </div>
  </Feature>
));
