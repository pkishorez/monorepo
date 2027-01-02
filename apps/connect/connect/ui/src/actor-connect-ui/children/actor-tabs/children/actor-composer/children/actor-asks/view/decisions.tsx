import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { AppToAdd } from '../../../../../view/shared/index.ts';
import type { Ask } from '../shared/index.ts';
import { SOFT_CLASS } from '../../../view/shared/index.ts';

interface Decides {
  readonly isOff: boolean;
  readonly on: (isYes: boolean) => void;
}

const BUTTON_CLASS = 'rounded-full text-control';

function Decision({
  no,
  yes,
  look,
  isOff,
  on,
  children,
}: Decides & {
  readonly no: string;
  readonly yes: string;
  readonly look: 'primary' | 'destructive';
  readonly children: ReactNode;
}) {
  return (
    <>
      <div className="max-h-[50dvh] overflow-y-auto overscroll-contain px-5 pb-1">
        {children}
      </div>
      <div className="grid grid-cols-2 gap-2 p-3">
        <Button
          type="button"
          variant="secondary"
          className={`${BUTTON_CLASS} ${SOFT_CLASS}`}
          disabled={isOff}
          onClick={() => on(false)}
        >
          {no}
        </Button>
        <Button
          type="button"
          variant={look}
          className={BUTTON_CLASS}
          disabled={isOff}
          onClick={() => on(true)}
        >
          {yes}
        </Button>
      </div>
    </>
  );
}

export function Delete({
  question,
  ...decides
}: Decides & { readonly question: string }) {
  return (
    <Decision {...decides} no="Keep" yes="Delete" look="destructive">
      <p className="text-control font-semibold text-pretty wrap-anywhere">
        {question}
      </p>
    </Decision>
  );
}

export function AddApp({
  ask: { app, folder, isNew },
  computer,
  ...decides
}: Decides & {
  readonly ask: Extract<Ask, { _tag: 'AddApp' }>;
  readonly computer: string;
}) {
  return (
    <Decision {...decides} no="Not now" yes="Add" look="primary">
      <AppToAdd app={app} folder={folder} isNew={isNew} computer={computer} />
    </Decision>
  );
}
