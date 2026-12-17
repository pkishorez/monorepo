import type { AppRuntime } from '../../shared/app/index.ts';
import type { Running } from '../../shared/start/app/index.ts';
import type { Hooks } from './hooks.ts';

const nothing = () => null;
const deaf = () => () => {};

export const startHooks = ({
  useRunning,
  useSyncExternalStore,
}: Pick<Hooks, 'useSyncExternalStore'> & {
  readonly useRunning: () => Running | null;
}) => ({
  useRuntime: (): AppRuntime | null => {
    const running = useRunning();
    return useSyncExternalStore(
      running?.listen ?? deaf,
      running?.now ?? nothing,
      nothing,
    );
  },
});
