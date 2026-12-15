import { registry } from '@kestack/kabuki/react';
import { recorderOf } from './recorder.ts';

export const recordMounted = (skip: (name: string) => boolean) =>
  registry.watch((app, mounted) => {
    if (mounted && !skip(app.name)) recorderOf(app);
  });
