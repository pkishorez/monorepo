import { createContext, use } from 'react';
import type { ReactNode } from 'react';
import { Saving, savingClass } from '@kestack/web-platform/ui/blocks/saving';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { AddSeen, SavingSeen } from '../../shared/index.ts';

interface Shared {
  readonly savings: ReadonlyMap<string, SavingSeen>;
  readonly adds: ReadonlyArray<AddSeen>;
  readonly onWhy: (changeId: string, name: string) => void;
}

const SavingsContext = createContext<Shared>({
  savings: new Map(),
  adds: [],
  onWhy: () => {},
});

export function Savings({
  children,
  ...shared
}: Shared & { readonly children: ReactNode }) {
  return <SavingsContext value={shared}>{children}</SavingsContext>;
}

export const useAdds = (computerId: string) =>
  use(SavingsContext).adds.filter((add) => add.computerId === computerId);

interface Marked {
  readonly about: string;
  readonly name: string;
}

export function SavingMark({
  about,
  name,
  className,
}: Marked & { readonly className?: string }) {
  const { savings, onWhy } = use(SavingsContext);
  const seen = savings.get(about);
  const status = seen?.saving ?? 'saved';
  return (
    <Saving
      status={status}
      why={`Why “${name}” is not saved`}
      className={cn(
        status !== 'queued' &&
          status !== 'failed' &&
          'w-0 min-w-0 justify-end overflow-visible',
        className,
      )}
      onWhy={() => {
        if (seen !== undefined) onWhy(seen.changeId, name);
      }}
    />
  );
}

export function RowSaving({ about }: Pick<Marked, 'about'>) {
  const status = use(SavingsContext).savings.get(about)?.saving;
  return status === 'failed' ? null : (
    <SavingMark
      about={about}
      name=""
      className={cn(status !== 'queued' && '-ml-3')}
    />
  );
}

export function SavingRow({
  about,
  name,
  children,
}: Marked & { readonly children: ReactNode }) {
  const status = use(SavingsContext).savings.get(about)?.saving ?? 'saved';
  return (
    <div className="flex items-center">
      <div className={cn('min-w-0 flex-1', savingClass(status))}>
        {children}
      </div>
      {status === 'failed' && (
        <SavingMark about={about} name={name} className="mr-1" />
      )}
    </div>
  );
}
