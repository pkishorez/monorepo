import { useState } from 'react';
import { feedback } from '../../foundations/index.ts';

type Layer<Details> = {
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?:
    | ((open: boolean, details: Details) => void)
    | undefined;
};

export const useLayer = <Details extends { readonly canceled: boolean }>({
  open,
  defaultOpen = false,
  onOpenChange,
}: Layer<Details>) => {
  const [opened, setOpened] = useState(defaultOpen);
  return {
    open: open ?? opened,
    onOpenChange: (next: boolean, details: Details) => {
      onOpenChange?.(next, details);
      if (details.canceled) return;
      setOpened(next);
      if (next) feedback('open');
    },
  };
};
