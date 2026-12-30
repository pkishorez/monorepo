import { GoogleButton, GoogleLogo } from '@kestack/auth-toolkit/google-button';
import { Roll } from '@kestack/web-platform/ui/components/roll';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { feedback } from '@kestack/web-platform/ui/foundations';

const READY = 'Continue with Google';

const LEAVING = 'Opening Google…';

export function GoogleSignIn({
  isLeaving,
  onSignIn,
}: {
  readonly isLeaving: boolean;
  readonly onSignIn: () => void;
}) {
  return (
    <GoogleButton
      theme="contrast"
      size="large"
      disabled={isLeaving}
      aria-busy={isLeaving}
      onPointerDown={() => feedback('press')}
      onClick={onSignIn}
      className="press w-full focus-visible:outline-2! focus-visible:outline-offset-2 focus-visible:outline-ring!"
    >
      <Roll says={isLeaving ? 'waiting' : 'ready'} className="mr-3 size-5">
        <span className="grid size-5 place-items-center">
          {isLeaving ? (
            <Spinner size="large" aria-hidden="true" />
          ) : (
            <GoogleLogo />
          )}
        </span>
      </Roll>
      <Roll
        says={isLeaving ? LEAVING : READY}
        room={[READY, LEAVING]}
        className={`text-left font-medium transition-opacity ${isLeaving ? 'opacity-65' : ''}`}
      />
    </GoogleButton>
  );
}
