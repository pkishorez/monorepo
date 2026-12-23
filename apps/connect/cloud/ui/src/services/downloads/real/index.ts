import { Effect, Layer, Stream } from 'effect';
import { Downloads as Device } from '@kestack/plugin-downloads';
import type { DownloadsError } from '@kestack/plugin-downloads';
import { Downloads, DownloadsFailed } from '../contract/index.ts';

const failed = ({ why }: DownloadsError) =>
  new DownloadsFailed({ message: why });

export const deviceDownloadsLayer = Layer.effect(Downloads)(
  Effect.map(Device, (device) => ({
    start: (which) => Effect.mapError(device.start(which), failed),
    remove: (id) => Effect.mapError(device.remove(id), failed),
    list: Stream.mapError(device.list, failed),
    open: (id) => Effect.mapError(device.file(id), failed),
  })),
).pipe(Layer.provide(Device.layer));
