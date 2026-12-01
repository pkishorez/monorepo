import { createContext, useContext, type ReactNode } from 'react';
import {
  StackBack,
  type useStack,
} from '@kestack/web-platform/ui/blocks/stack';

type Outer = ReturnType<typeof useStack>;

const OuterStack = createContext<Outer>(null);

export function OuterStackProvider({
  value,
  children,
}: {
  readonly value: Outer;
  readonly children: ReactNode;
}) {
  return <OuterStack value={value}>{children}</OuterStack>;
}

export function ConnectBack({ onUp }: { readonly onUp: () => void }) {
  const outer = useContext(OuterStack);
  return (
    <StackBack
      aria-label="Back to Connect"
      onUp={() => {
        if (outer?.hasBelow && !outer.isBelow) outer.back();
        else onUp();
      }}
    >
      Connect
    </StackBack>
  );
}
