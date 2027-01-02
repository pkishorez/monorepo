import { RpcSerialization } from 'effect/rpc';

export const serializationLayer = (binary: boolean | undefined) =>
  binary === true
    ? RpcSerialization.layerSchemaBinary()
    : RpcSerialization.layerJson;
