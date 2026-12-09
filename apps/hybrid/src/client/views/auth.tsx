import { View } from '@kestack/kabuki/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  IFrame,
  KestackLoading,
} from '@kestack/web-platform/ui/components/iframe';
import { LogInIcon, LogOutIcon, UserRoundIcon } from 'lucide-react';
import { Pages } from '../../shared/pages/index.ts';
import { DOCS } from '../docs/index.ts';
import { Card, Feature, ICONS, Section } from '../components/index.ts';

/*
 * Who is signed in, with a button to sign in or out, and below it the API
 * Worker's `/whoami` in a frame on its own origin. The frame waits until
 * the page knows who is signed in, and is drawn again whenever that
 * changes, so it loads once and always shows what the cookie says now.
 */

const FRAME = 'h-28 w-full rounded-2xl bg-card shadow-card';

export const AuthView = View.make(Pages.AuthLive, ({ root, model, send }) => (
  <Feature
    title="Sign-in"
    subtitle="One sign-in for every page on the domain."
    icon={ICONS.Auth}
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
      <Section title="Another origin, in a frame">
        {model.whoami === null || model.checking ? (
          <div className={`grid place-items-center ${FRAME}`}>
            <KestackLoading />
          </div>
        ) : (
          <IFrame
            key={model.person?.email ?? 'nobody'}
            title="Who the API Worker sees"
            src={model.whoami}
            className={FRAME}
          />
        )}
      </Section>
    </div>
  </Feature>
));
