import type { DataOf } from '@kestack/kabuki/types';
import { BUILT_IN, runsOn } from '../../../../logic/shared/index.ts';
import type { PluginsShape } from './shape.ts';

type Data = DataOf<typeof PluginsShape>;

export const pluginsListed = ({ model }: Data) =>
  BUILT_IN.map((plugin) => ({
    ...plugin,
    on: runsOn(model.account, plugin.name).map((computer) => ({
      id: computer.id,
      name: computer.name,
      status: computer.statuses[plugin.name] ?? null,
    })),
  }));
