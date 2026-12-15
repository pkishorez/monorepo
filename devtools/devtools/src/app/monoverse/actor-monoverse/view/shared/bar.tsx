import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Header } from '@kestack/web-platform/ui/blocks/header';
import { ChevronLeftIcon } from 'lucide-react';

interface Back {
  readonly label: string;
  readonly go: () => void;
}

export function Bar({
  back,
  under,
  children,
}: {
  readonly back: Back | null;
  readonly under?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <Header {...(under === undefined ? {} : { under })}>
      {back === null ? null : (
        <Button
          size="icon"
          variant="ghost"
          aria-label={back.label}
          onClick={back.go}
        >
          <ChevronLeftIcon className="size-5!" />
        </Button>
      )}
      {children}
    </Header>
  );
}
