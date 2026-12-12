import { ShareIcon, SquarePlusIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../../../../ui/components/button/index.ts';

/** iOS Safari has no install API; the user adds the app from the Share sheet. */
export const IosSteps = (): ReactNode => (
  <ol className="flex flex-col gap-3 text-body">
    <li className="flex items-center gap-3">
      <ShareIcon aria-hidden="true" className="size-5 shrink-0" />
      <span>
        Tap <strong className="font-medium">Share</strong> in the browser
        toolbar.
      </span>
    </li>
    <li className="flex items-center gap-3">
      <SquarePlusIcon aria-hidden="true" className="size-5 shrink-0" />
      <span>
        Choose <strong className="font-medium">Add to Home Screen</strong>.
      </span>
    </li>
  </ol>
);

/** The primary action last; the Button is a thumb's size on touch. */
export const InstallActions = (props: {
  readonly manual: boolean;
  readonly onInstall: () => void;
  readonly onDismiss: () => void;
}): ReactNode =>
  props.manual ? (
    <Button onClick={props.onDismiss}>Got it</Button>
  ) : (
    <>
      <Button variant="ghost" onClick={props.onDismiss}>
        Not now
      </Button>
      <Button onClick={props.onInstall}>Install</Button>
    </>
  );
