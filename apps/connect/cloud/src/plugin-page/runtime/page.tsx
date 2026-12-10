import {
  type ComponentType,
  createContext,
  type ReactNode,
  useContext,
} from 'react';
import type { Layer } from 'effect';
import type { browser } from '@kestack/kabuki/routing';
import type { Rpc, RpcGroup } from 'effect/rpc';
import type { Store } from '@kestack/std-toolkit/replica';
import type { ConnectUiHost } from './host.ts';

type ContractOf<Rpcs extends Rpc.Any> = {
  readonly name: string;
  readonly api: RpcGroup.RpcGroup<Rpcs>;
};

export interface PluginPage<Rpcs extends Rpc.Any = any> {
  readonly name: string;
  readonly api: RpcGroup.RpcGroup<Rpcs>;
  readonly Page: ComponentType;
}

export interface PageParts {
  readonly Page: ComponentType;
}

export const define = <Rpcs extends Rpc.Any>(
  contract: ContractOf<Rpcs>,
  parts: PageParts,
): PluginPage<Rpcs> => ({ name: contract.name, api: contract.api, ...parts });

export interface PageHost {
  readonly layer: Layer.Layer<ConnectUiHost | Store>;
  readonly router?: ReturnType<typeof browser>;
}

const Host = createContext<PageHost | null>(null);

export function PageHostProvider({
  host,
  children,
}: {
  readonly host: PageHost;
  readonly children: ReactNode;
}) {
  return <Host.Provider value={host}>{children}</Host.Provider>;
}

export const usePageHost = (): PageHost => {
  const host = useContext(Host);
  if (host === null)
    throw new Error('A Plugin page is drawn only inside its PageHostProvider');
  return host;
};

export const isPluginPage = (value: unknown): value is PluginPage =>
  typeof value === 'object' &&
  value !== null &&
  'name' in value &&
  typeof value.name === 'string' &&
  'Page' in value &&
  typeof value.Page === 'function';
