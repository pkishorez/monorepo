import { View } from '@kestack/kabuki/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { LogInIcon, LogOutIcon } from 'lucide-react';
import { Pages } from '../../shared/pages/index.ts';
import { PageIntro } from '../components/index.ts';

/*
 * Who is signed in, with a button to sign in or out, and below it the API
 * Worker's `/whoami` in an iframe on its own origin. The iframe is drawn
 * again whenever the Account changes, so it always shows what the cookie
 * says now.
 */

export const AuthView = View.make(Pages.AuthLive, ({ root, model, send }) => (
  <div {...root} className="space-y-8">
    <PageIntro title="Auth">
      Sign in once with Google. The Auth Worker's cookie covers every page on
      the domain, so the frame below, served from another origin, is signed in
      too.
    </PageIntro>
    <section
      aria-label="This page"
      className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-4"
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted-foreground">This page</p>
        <p className="truncate font-medium">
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
    </section>
    <section className="space-y-3">
      <h2 className="text-lg font-semibold tracking-tight">
        Another origin, in a frame
      </h2>
      {model.whoami !== null && (
        <iframe
          key={model.checking ? 'checking' : (model.person?.email ?? 'nobody')}
          title="Who the API Worker sees"
          src={model.whoami}
          className="h-28 w-full rounded-xl border border-border bg-background"
        />
      )}
    </section>
  </div>
));
