import { createContext, use } from 'react';
import type { ReactNode } from 'react';

interface InComposer {
  readonly isListening: boolean;
  readonly notSent: string;
  readonly view: ReactNode;
}

interface Shared {
  readonly shown: string | null;
  readonly pill: ReactNode;
  readonly newChat: InComposer | null;
  readonly chats: ReadonlyMap<string, InComposer>;
}

const ComposersContext = createContext<Shared>({
  shown: null,
  pill: null,
  newChat: null,
  chats: new Map(),
});

export function Composers({
  children,
  ...shared
}: Shared & { readonly children: ReactNode }) {
  return <ComposersContext value={shared}>{children}</ComposersContext>;
}

const useComposer = (chatId: string | null) => {
  const { newChat, chats } = use(ComposersContext);
  return chatId === null ? newChat : (chats.get(chatId) ?? null);
};

export function ComposerSlot({ chatId }: { readonly chatId: string | null }) {
  const { shown, pill } = use(ComposersContext);
  const composer = useComposer(chatId);
  if (composer === null) return null;
  return (
    <>
      {chatId === shown && pill}
      {composer.view}
    </>
  );
}

export const useUnsaid = (chatId: string) => {
  const composer = useComposer(chatId);
  return {
    isListening: composer?.isListening ?? false,
    notSent: composer?.notSent ?? '',
  };
};
