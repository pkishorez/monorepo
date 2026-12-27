import { Layer } from 'effect';
import { replicaLayer } from './replica/index.ts';
import { keptAppCodeLayer } from './services/app-code/real/index.ts';
import { appStorageLayer } from './services/app-storage/real/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { cloudUiLayer } from './services/cloud-ui/real/index.ts';
import { connectServerLayer } from './services/connect-server/real/index.ts';

export const overPortLayer = (port: MessagePort) =>
  replicaLayer.pipe(
    Layer.provideMerge(
      Layer.mergeAll(cloudLayer, keptAppCodeLayer, appStorageLayer),
    ),
    Layer.provideMerge(Layer.merge(cloudUiLayer(port), connectServerLayer)),
  );
