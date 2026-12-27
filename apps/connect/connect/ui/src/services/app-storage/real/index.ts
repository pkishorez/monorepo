import { Effect, Layer } from 'effect';
import { ReplicaStorage } from '@kestack/replica-toolkit';
import { AppStorage } from '../contract/index.ts';

const inFolder = (
  whole: ReplicaStorage['Service'],
  folder: string,
): ReplicaStorage['Service'] => {
  const inside = (path: string) => (path === '' ? folder : `${folder}/${path}`);
  const outside = (path: string) => path.slice(folder.length + 1);
  return {
    engine: whole.engine,
    prefix: inside(whole.prefix),
    open: (spec) =>
      Effect.map(whole.open({ ...spec, path: inside(spec.path) }), (table) => ({
        ...table,
        path: outside(table.path),
      })),
    list: (under) =>
      Effect.map(whole.list(inside(under)), (paths) => paths.map(outside)),
    remove: (under) => whole.remove(inside(under)),
    lock: (name, effect, whileWaiting) =>
      whole.lock(inside(name), effect, whileWaiting),
    broadcast: {
      send: (topic, message) => whole.broadcast.send(inside(topic), message),
      listen: (topic) => whole.broadcast.listen(inside(topic)),
    },
    local: (key, make) => whole.local(inside(key), make),
  };
};

export const appStorageLayer = Layer.effect(AppStorage)(
  Effect.map(ReplicaStorage, (whole) => ({
    storage: (folder) => Layer.succeed(ReplicaStorage)(inFolder(whole, folder)),
  })),
);
