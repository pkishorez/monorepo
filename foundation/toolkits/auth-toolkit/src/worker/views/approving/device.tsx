import { CircleCheck, CircleX, MonitorSmartphone } from 'lucide-react';
import type { FormEvent } from 'react';
import { View } from '@kestack/kabuki/react';
import { deviceCodeFailure } from '../../pages/api/index.ts';
import { approving } from './approving.ts';
import { DeviceLive, pendingRequest } from '../../pages/index.ts';
import {
  Button,
  NoteField,
  noteIn,
  Notice,
  Skeleton,
} from '../shared/ui/index.ts';
import { AccountPicker, PickerPlaceholder } from './account-picker.tsx';
import { Frame } from '../shared/frame/frame.tsx';
import { GoogleSignIn } from '../shared/frame/google-sign-in.tsx';
import {
  TaskHeading,
  TaskHeadingPlaceholder,
} from '../shared/frame/heading.tsx';
import { useRoot } from '../shared/root.ts';
import {
  Stale,
  Unready,
  useOnline,
  useShown,
  useWaited,
} from '../shared/frame/unready.tsx';
import type { UnreadyProps } from '../shared/frame/unready.tsx';

const spaced = (code: string) =>
  /^[A-Z0-9]{8}$/i.test(code) ? `${code.slice(0, 4)}-${code.slice(4)}` : code;

function Entering({
  code,
  failure,
  product,
  checking,
  onCode,
}: {
  code: string;
  failure: string | null;
  product: string;
  checking: boolean;
  onCode: (code: string) => void;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const typed = new FormData(event.currentTarget).get('code');
    onCode(typeof typed === 'string' ? typed : '');
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col">
      <TaskHeading
        mark={<MonitorSmartphone aria-hidden="true" className="size-5" />}
        title="Enter the code from your device"
        lead={`Your device shows a code when it asks to sign in to ${product}.`}
      />
      <label htmlFor="device-code" className="mt-8 text-sm font-medium">
        Code
      </label>
      <input
        id="device-code"
        name="code"
        defaultValue={code}
        autoComplete="off"
        autoCapitalize="characters"
        enterKeyHint="go"
        spellCheck={false}
        data-1p-ignore
        data-lpignore="true"
        aria-invalid={failure ? true : undefined}
        aria-describedby={failure ? 'device-code-error' : undefined}
        placeholder="ABCD-EFGH"
        className="mt-2 h-12 rounded-lg bg-surface px-3.5 font-mono text-lg tracking-[0.12em] uppercase shadow-[0_0_0_1px_var(--color-line)] outline-none transition-shadow duration-150 placeholder:text-faint placeholder:normal-case hover:shadow-[0_0_0_1px_var(--color-faint)] focus-visible:shadow-[0_0_0_2px_var(--color-ring)] aria-[invalid]:shadow-[0_0_0_1px_var(--color-danger)] aria-[invalid]:focus-visible:shadow-[0_0_0_2px_var(--color-danger)] focus-visible:outline-none motion-reduce:transition-none"
      />
      {failure ? (
        <div id="device-code-error" className="mt-3">
          <Notice>{failure}</Notice>
        </div>
      ) : null}
      <Button
        type="submit"
        tone="primary"
        size="lg"
        className="mt-6"
        busy={checking && 'Checking the code…'}
      >
        Continue
      </Button>
    </form>
  );
}

function DevicePlaceholder() {
  const last = useRoot().last.current;
  const product = last?.brand.name ?? 'your';
  return (
    <div className="flex flex-col">
      <TaskHeadingPlaceholder
        title="Sign in to acme-cli?"
        lead={`acme-cli is asking to use your ${product} account. Approve only if you started this yourself.`}
      />
      <Skeleton className="mt-8 h-20 rounded-xl" />
      <div className="mt-6 flex flex-col gap-3">
        <PickerPlaceholder count={last?.accounts.list.length ?? 1} />
        <div className="mt-3 flex flex-col gap-2">
          <Skeleton className="h-11 rounded-lg" />
          <Skeleton className="h-11 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function DeviceUnready({ result, retry }: UnreadyProps) {
  return (
    <Unready result={result} title="Approve a sign-in" retry={retry}>
      <DevicePlaceholder />
    </Unready>
  );
}

export const DeviceView = View.make(DeviceLive, (self) => {
  const { props, model, send } = self;
  const shown = useShown(self.data.page.value);
  const waited = useWaited(shown);
  const online = useOnline();
  const retry = () => self.send({ _tag: 'Retried' });
  if (shown._tag !== 'Success')
    return <DeviceUnready result={shown} retry={retry} />;
  const { value: data, refreshing } = shown;
  const offline = !online || shown.trouble?.offline === true;
  const { brand, lookup } = data;
  const hint = props.query.account;
  const device = <MonitorSmartphone aria-hidden="true" className="size-5" />;
  const found = pendingRequest(data);
  const entering = (failure: string | null) => (
    <Entering
      product={brand.name}
      code={
        (lookup?._tag === 'Found' ? lookup.userCode : undefined) ??
        props.query.code ??
        props.query.user_code ??
        ''
      }
      failure={failure}
      checking={refreshing}
      onCode={(code: string) => send({ _tag: 'CodeEntered', code })}
    />
  );

  const body = (() => {
    switch (self._tag) {
      case 'Ended':
        return entering(self.state.failure);
      case 'Done':
        return self.state.approved ? (
          <TaskHeading
            mark={<CircleCheck aria-hidden="true" className="size-5" />}
            tone="success"
            title={`You're signed in on ${self.state.app}`}
            lead="You can close this tab and go back to your device."
          />
        ) : (
          <TaskHeading
            mark={<CircleX aria-hidden="true" className="size-5" />}
            title="Sign-in cancelled"
            lead={`${self.state.app} wasn't signed in. You can close this tab.`}
          />
        );
      case 'Asking':
      case 'Answering':
      case 'SigningIn': {
        if (!found) {
          const failure = self._tag === 'Asking' ? self.state.failure : null;
          return entering(
            failure ??
              (lookup === null
                ? null
                : lookup._tag === 'Failed'
                  ? deviceCodeFailure(lookup.code, lookup.message)
                  : deviceCodeFailure('already_answered', '')),
          );
        }
        const { userCode } = found;
        const app = found.app ?? 'your device';
        const { chosen, missing } = approving(
          {
            accounts: data.accounts.list,
            active: data.accounts.active,
            chosen: model.chosen,
            overrode: model.overrode,
          },
          hint,
        );
        const answering = self._tag === 'Answering' ? self.state.approve : null;
        const signingIn = self._tag === 'SigningIn';
        const failure = self._tag === 'Asking' ? self.state.failure : null;
        const none = data.accounts.list.length === 0;
        return (
          <form
            className="flex flex-col"
            onSubmit={(event) => {
              event.preventDefault();
              if (chosen && !missing)
                send({
                  _tag: 'Approved',
                  userId: chosen.id,
                  note: noteIn(event.currentTarget),
                });
            }}
          >
            <TaskHeading
              mark={device}
              title={`Sign in to ${app}?`}
              lead={`${app} is asking to use your ${brand.name} account. Approve only if you started this yourself.`}
            />
            <div className="mt-8 rounded-xl bg-muted px-4 py-3">
              <p className="text-sm text-muted-fg">
                Check that your device shows this code
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold tracking-[0.12em] tabular-nums select-all">
                {spaced(userCode)}
              </p>
            </div>
            <div className="mt-6 flex flex-col gap-3">
              {failure ? <Notice>{failure}</Notice> : null}
              {offline && !none && !missing ? (
                <Notice tone="warning">
                  You're offline. Connect to the internet to answer.
                </Notice>
              ) : null}
              {none ? (
                <>
                  <p className="text-muted-fg text-pretty">
                    {missing ? (
                      <>
                        Sign in as{' '}
                        <strong className="font-medium text-fg">
                          {missing}
                        </strong>{' '}
                        to approve.
                      </>
                    ) : (
                      'Sign in to approve.'
                    )}{' '}
                    You'll come back here to finish.
                  </p>
                  <GoogleSignIn
                    label={
                      missing ? 'Sign in with Google' : 'Continue with Google'
                    }
                    leaving={signingIn}
                    onClick={() =>
                      send({ _tag: 'SignInAsChosen', email: missing ?? '' })
                    }
                  />
                </>
              ) : missing ? (
                <>
                  <Notice tone="warning">
                    <strong className="font-medium">{missing}</strong> isn't
                    signed in on this browser. Sign in with it to approve.
                  </Notice>
                  <GoogleSignIn
                    label="Sign in with Google"
                    leaving={signingIn}
                    onClick={() =>
                      send({ _tag: 'SignInAsChosen', email: missing })
                    }
                  />
                  {chosen ? (
                    <Button
                      tone="ghost"
                      size="lg"
                      disabled={signingIn}
                      onClick={() =>
                        send({ _tag: 'Overrode', userId: chosen.id })
                      }
                    >
                      <span className="truncate">
                        Approve as {chosen.email} instead
                      </span>
                    </Button>
                  ) : null}
                </>
              ) : (
                <>
                  <AccountPicker
                    label="Approve as"
                    accounts={data.accounts.list}
                    chosen={chosen}
                    disabled={answering !== null}
                    onChoose={(userId) => send({ _tag: 'Chosen', userId })}
                  />
                  <div className="mt-3">
                    <NoteField
                      key={userCode}
                      label="Note (optional)"
                      hint="Helps you tell this device apart later. Only you see it."
                      disabled={answering !== null}
                    />
                  </div>
                  <div className="mt-3 flex flex-col gap-2">
                    <Button
                      type="submit"
                      tone="primary"
                      size="lg"
                      disabled={!chosen || offline || answering === false}
                      busy={answering === true && 'Approving…'}
                    >
                      Approve
                    </Button>
                    <Button
                      tone="secondary"
                      size="lg"
                      disabled={!chosen || offline || answering === true}
                      busy={answering === false && 'Cancelling…'}
                      onClick={() =>
                        chosen && send({ _tag: 'Denied', userId: chosen.id })
                      }
                    >
                      Cancel
                    </Button>
                  </div>
                </>
              )}
            </div>
          </form>
        );
      }
    }
  })();

  return (
    <Frame
      data={data}
      title="Approve a sign-in"
      waited={waited}
      refreshing={shown.refreshing}
    >
      <Stale
        trouble={shown.trouble}
        retrying={shown.refreshing}
        retry={retry}
      />
      {body}
    </Frame>
  );
});
