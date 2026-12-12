import type { ReactNode } from 'react';
import { Waiting } from '../../../view/shared/index.ts';
import type { Self } from './props.ts';

export function Quiet({ children }: { readonly children: ReactNode }) {
  return (
    <p className="text-body text-pretty text-muted-foreground">{children}</p>
  );
}

export function Absent({
  self,
  what,
}: {
  readonly self: Self;
  readonly what: string;
}) {
  const { item } = self.props;
  const why = self.data.read.value?.why ?? null;
  if (why === null) return <Waiting />;
  return (
    <Quiet>
      {item.online
        ? why
        : `The ${what} are on ${item.computerName}, which is away.`}
    </Quiet>
  );
}
