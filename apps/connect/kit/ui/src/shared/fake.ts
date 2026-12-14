import { createContext, useContext } from 'react';
import type { ComponentType, ReactElement, ReactNode } from 'react';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/react/types';
import type { AnyActor } from '@kestack/kabuki/types';

export interface FakeMode {
  readonly on: boolean;
  readonly turnOn: (() => void) | null;
  readonly stories: ((trigger: ReactElement) => ReactNode) | null;
}

export const FakeModeContext = createContext<FakeMode>({
  on: false,
  turnOn: null,
  stories: null,
});

export const useFakeMode = (): FakeMode => useContext(FakeModeContext);

export interface FakeStoriesProps {
  readonly app: AppRuntime;
  readonly actor: AnyActor;
  readonly world: FakeWorld;
  readonly trigger: ReactElement;
  readonly startOpen: boolean;
  readonly storageKey: string;
  readonly onTurnOff: () => void;
}

export interface FakeOption {
  readonly world: FakeWorld;
  readonly Stories: ComponentType<FakeStoriesProps>;
}
