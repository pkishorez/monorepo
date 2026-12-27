import { Context } from 'effect';
import type { Layer } from 'effect';
import type { ReplicaStorage } from '@kestack/replica-toolkit';

export class AppStorage extends Context.Service<
  AppStorage,
  { readonly storage: (folder: string) => Layer.Layer<ReplicaStorage> }
>()('ConnectUi/service/AppStorage') {}
