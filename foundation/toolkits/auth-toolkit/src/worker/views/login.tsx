import { LogIn, UserPlus } from 'lucide-react';
import { View } from '@kestack/kabuki/react';
import { returnDestination, signInFailure } from '../pages/api/index.ts';
import { LoginLive } from '../pages/index.ts';
import {
  LinkButton,
  Notice,
  Skeleton,
  SkeletonText,
} from './shared/ui/index.ts';
import { Frame } from './shared/frame/frame.tsx';
import {
  TaskHeading,
  TaskHeadingPlaceholder,
} from './shared/frame/heading.tsx';
import { GoogleSignIn } from './shared/frame/google-sign-in.tsx';
import { useRoot } from './shared/root.ts';
import {
  Stale,
  Unready,
  useShown,
  useWaited,
} from './shared/frame/unready.tsx';
import type { UnreadyProps } from './shared/frame/unready.tsx';

function LoginPlaceholder() {
  const last = useRoot().last.current;
  return (
    <div className="flex flex-col">
      <TaskHeadingPlaceholder
        title={`Sign in to ${last?.brand.name ?? 'continue'}`}
        lead="Use your Google account."
      />
      <Skeleton className="mt-8 h-10 rounded-sm" />
      <p className="mt-8 text-sm text-pretty">
        <SkeletonText>
          Google shares your name, email address and picture with{' '}
          {last?.brand.name ?? 'the app'}.
        </SkeletonText>
      </p>
    </div>
  );
}

export function LoginUnready({ result, retry }: UnreadyProps) {
  return (
    <Unready result={result} title="Sign in" retry={retry}>
      <LoginPlaceholder />
    </Unready>
  );
}

export const LoginView = View.make(LoginLive, (self) => {
  const { props, model, send } = self;
  const shown = useShown(self.data.page.value);
  const waited = useWaited(shown);
  const retry = () => self.send({ _tag: 'Retried' });
  if (shown._tag !== 'Success')
    return <LoginUnready result={shown} retry={retry} />;
  const data = shown.value;
  const { brand, maxAccounts, continuing } = data;
  const { query } = props;
  const accounts = data.accounts.list.length;
  const adding = query.add_account !== undefined && accounts > 0;
  const full = adding && accounts >= maxAccounts;
  const back = returnDestination(query.return_to, data);
  const failure =
    model.failure ??
    signInFailure(query.error, query.error_description, brand.name);

  const title = adding
    ? 'Add another account'
    : query.client_id !== undefined || continuing !== null
      ? continuing
        ? `Sign in to continue to ${continuing}`
        : 'Sign in to continue'
      : `Sign in to ${brand.name}`;
  const lead = adding
    ? `Choose another Google account to keep signed in to ${brand.name} on this browser.`
    : query.client_id !== undefined || continuing !== null
      ? `You'll use your ${brand.name} account.`
      : 'Use your Google account.';

  return (
    <Frame
      data={data}
      title="Sign in"
      waited={waited}
      refreshing={shown.refreshing}
    >
      <Stale
        trouble={shown.trouble}
        retrying={shown.refreshing}
        retry={retry}
      />
      <div className="flex flex-col">
        <TaskHeading
          mark={
            adding ? (
              <UserPlus aria-hidden="true" className="size-5" />
            ) : (
              <LogIn aria-hidden="true" className="size-5" />
            )
          }
          title={title}
          lead={lead}
        />
        <div className="mt-8 flex flex-col gap-3">
          {failure ? <Notice>{failure}</Notice> : null}
          {full ? (
            <Notice tone="warning">
              This browser already holds {maxAccounts} accounts, the most it
              can. Sign out of one, then add another.
            </Notice>
          ) : (
            <GoogleSignIn
              leaving={model.leaving}
              onClick={() => send({ _tag: 'GoogleChosen' })}
            />
          )}
          {adding ? (
            <LinkButton tone="ghost" size="lg" href={back}>
              Cancel
            </LinkButton>
          ) : null}
        </div>
        <p className="mt-8 text-sm text-faint text-pretty">
          Google shares your name, email address and picture with {brand.name}.
        </p>
      </div>
    </Frame>
  );
});
