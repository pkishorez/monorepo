import {
  CircleHelp,
  Monitor,
  MonitorSmartphone,
  SquareTerminal,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { SignIn } from '../../pages/api/index.ts';
import { Button, Panel, useKept } from '../shared/ui/index.ts';
import { ago, onDay } from '../time.ts';
import { NoteLine } from './note.tsx';

const APP_ICON = { cli: SquareTerminal, native: MonitorSmartphone } as const;
const KIND_ICON = {
  browser: Monitor,
  device: SquareTerminal,
  unknown: CircleHelp,
} as const;

export const nameOf = (signIn: SignIn) => signIn.app?.name ?? signIn.name;

export const SignInIcon = ({ signIn }: { signIn: SignIn }) => {
  const Icon = signIn.app ? APP_ICON[signIn.app.kind] : KIND_ICON[signIn.kind];
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-fg">
      <Icon aria-hidden="true" className="size-[18px]" />
    </span>
  );
};

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-6 text-sm">
      <dt className="shrink-0 text-muted-fg">{name}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  );
}

export function SignInPanel({
  signIn,
  pending,
  focusOnClose,
  onClose,
  onNote,
  onSignOut,
}: {
  signIn: SignIn | undefined;
  pending: boolean;
  focusOnClose: () => HTMLElement | null | false;
  onClose: () => void;
  onNote: (id: string) => void;
  onSignOut: (id: string) => void;
}) {
  const shown = useKept(signIn);
  if (!shown) return null;
  const name = nameOf(shown);
  return (
    <Panel
      open={signIn !== undefined}
      onClose={onClose}
      busy={pending}
      focusOnClose={focusOnClose}
      mark={<SignInIcon signIn={shown} />}
      title={name}
      lead={shown.app ? shown.name : undefined}
      action={
        <Button
          size="lg"
          busy={pending && 'Signing out…'}
          onClick={() => onSignOut(shown.id)}
        >
          <span className="truncate">Sign out of {name}</span>
        </Button>
      }
    >
      <dl className="divide-y divide-line">
        <Fact name="Last active">{ago(shown.lastActiveAt)}</Fact>
        <Fact name="Signed in">{onDay(shown.createdAt)}</Fact>
      </dl>
      <div className="border-t border-line pt-1">
        <NoteLine
          note={shown.note}
          about={name}
          disabled={pending}
          onAsk={() => onNote(shown.id)}
        />
      </div>
    </Panel>
  );
}
