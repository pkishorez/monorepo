import { TriangleAlert } from 'lucide-react';
import { View } from '@kestack/kabuki/react';
import { loginHref, signInFailure } from '../pages/api/index.ts';
import { ErrorPageLive } from '../pages/index.ts';
import { LinkButton, Skeleton } from './shared/ui/index.ts';
import { Frame } from './shared/frame/frame.tsx';
import {
  TaskHeading,
  TaskHeadingPlaceholder,
} from './shared/frame/heading.tsx';
import {
  Stale,
  Unready,
  useShown,
  useWaited,
} from './shared/frame/unready.tsx';
import type { UnreadyProps } from './shared/frame/unready.tsx';

export function ErrorUnready({ result, retry }: UnreadyProps) {
  return (
    <Unready result={result} title="Sign-in didn't finish" retry={retry}>
      <div className="flex flex-col">
        <TaskHeadingPlaceholder
          title="Sign-in didn't finish"
          lead="Google sign-in didn't finish. Try again."
        />
        <Skeleton className="mt-8 h-11 rounded-lg" />
      </div>
    </Unready>
  );
}

export const ErrorView = View.make(ErrorPageLive, (self) => {
  const { props } = self;
  const shown = useShown(self.data.page.value);
  const waited = useWaited(shown);
  const retry = () => self.send({ _tag: 'Retried' });
  if (shown._tag !== 'Success')
    return <ErrorUnready result={shown} retry={retry} />;
  const data = shown.value;
  const { error, error_description, return_to } = props.query;
  const reason =
    signInFailure(error, error_description, data.brand.name) ??
    "There's no failed sign-in to explain. Sign in again to carry on.";
  return (
    <Frame
      data={data}
      title="Sign-in didn't finish"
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
          mark={<TriangleAlert aria-hidden="true" className="size-5" />}
          tone="warning"
          title="Sign-in didn't finish"
          lead={reason}
        />
        {error ? (
          <p className="mt-3 text-sm text-muted-fg">
            Code: <code className="font-mono break-all">{error}</code>
          </p>
        ) : null}
        <div className="mt-8 flex flex-col gap-2">
          <LinkButton
            tone="primary"
            size="lg"
            href={loginHref(return_to, false, data)}
          >
            Try signing in again
          </LinkButton>
          {data.accounts.active ? (
            <LinkButton tone="ghost" size="lg" href="/">
              Go to your account
            </LinkButton>
          ) : null}
        </div>
      </div>
    </Frame>
  );
});
