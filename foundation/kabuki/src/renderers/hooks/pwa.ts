import { SubscriptionRef } from 'effect';
import {
  InstallState,
  PwaStatus,
  displayMode,
  followRef,
  install,
  installActions,
  online,
  pwaActions,
  pwaVersion,
  startPwa,
  storageActions,
  storagePersistence,
} from '../../shared/pwa/page/index.ts';
import type {
  DisplayModeValue,
  LazyService,
  PwaService,
  PwaVersion,
} from '../../shared/pwa/page/index.ts';
import type { Hooks } from './hooks.ts';

const NOT_INSTALLABLE = InstallState.Unsupported();
const NO_WORKER = PwaStatus.Unsupported();

const subscriptionHook =
  ({
    useCallback,
    useSyncExternalStore,
  }: Pick<Hooks, 'useCallback' | 'useSyncExternalStore'>) =>
  <A>(ref: SubscriptionRef.SubscriptionRef<A> | undefined, fallback: A): A => {
    const subscribe = useCallback(
      (changed: () => void) =>
        ref === undefined ? () => {} : followRef(ref, changed),
      [ref],
    );
    return useSyncExternalStore(
      subscribe,
      () => (ref === undefined ? fallback : SubscriptionRef.getUnsafe(ref)),
      () => fallback,
    );
  };

export const pwaHooks = ({
  useEffect,
  useMemo,
  useProvidedPwa,
  useState,
  ...store
}: Pick<
  Hooks,
  'useCallback' | 'useEffect' | 'useMemo' | 'useState' | 'useSyncExternalStore'
> & {
  readonly useProvidedPwa: () => PwaService | null;
}) => {
  const useSubscriptionRef = subscriptionHook(store);

  return {
    usePwa: (): {
      readonly status: PwaStatus;
      readonly version: PwaVersion;
      readonly checkForUpdate: () => Promise<void>;
      readonly applyUpdate: () => Promise<void>;
    } => {
      const pwa = useProvidedPwa();
      const status = useSubscriptionRef(pwa?.status, NO_WORKER);
      const version = useMemo(pwaVersion, []);
      return useMemo(
        () => ({ status, version, ...pwaActions(pwa) }),
        [status, version, pwa],
      );
    },

    useStartedPwa: (): PwaService | null => {
      const [pwa, setPwa] = useState<PwaService | null>(null);
      useEffect(() => {
        const stop = startPwa(setPwa);
        return () => {
          setPwa(null);
          stop();
        };
      }, []);
      return pwa;
    },
  };
};

export const pwaExtrasHooks = ({
  useEffect,
  useMemo,
  useState,
  ...store
}: Pick<
  Hooks,
  'useCallback' | 'useEffect' | 'useMemo' | 'useState' | 'useSyncExternalStore'
>) => {
  const useSubscriptionRef = subscriptionHook(store);

  const useService = <S>(service: LazyService<S>): S | undefined => {
    const [value, setValue] = useState(service.now);
    useEffect(
      () =>
        value === undefined
          ? service.start((built) => setValue(built))
          : undefined,
      [value],
    );
    return value;
  };

  return {
    useDisplayMode: (): DisplayModeValue =>
      useSubscriptionRef(useService(displayMode)?.mode, 'browser'),

    useOnline: (): boolean =>
      useSubscriptionRef(useService(online)?.online, true),

    useInstall: (): {
      readonly state: InstallState;
      readonly prompt: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
      readonly dismiss: () => void;
    } => {
      const service = useService(install);
      const state = useSubscriptionRef(service?.state, NOT_INSTALLABLE);
      return useMemo(
        () => ({ state, ...installActions(service) }),
        [state, service],
      );
    },

    useStoragePersistence: (): {
      readonly persisted: boolean | null;
      readonly persist: () => Promise<boolean | null>;
      readonly estimate: () => Promise<{
        readonly usage: number;
        readonly quota: number;
      } | null>;
    } => {
      const service = useService(storagePersistence);
      const [persisted, setPersisted] = useState<boolean | null>(null);
      const asked = useMemo(() => storageActions(service), [service]);

      useEffect(() => {
        if (service === undefined) return;
        let mounted = true;
        void asked.persisted().then((value) => mounted && setPersisted(value));
        return () => {
          mounted = false;
        };
      }, [service, asked]);

      return useMemo(
        () => ({
          persisted,
          persist: async () => {
            const value = await asked.persist();
            setPersisted(value);
            return value;
          },
          estimate: asked.estimate,
        }),
        [persisted, asked],
      );
    },
  };
};
