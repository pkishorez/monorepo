import { Schema } from 'effect';

export const OpenTunnel = Schema.Struct({
  address: Schema.String,
  key: Schema.String,
});

export const KEY = 'key';

export const linkThrough = ({ address, key }: OpenTunnel, path: string) =>
  `${address}${path}?${KEY}=${key}`;

export type OpenTunnel = typeof OpenTunnel.Type;
