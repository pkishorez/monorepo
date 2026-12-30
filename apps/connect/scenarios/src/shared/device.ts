import type { Page } from 'playwright-core';
import type { BrowserHow, Run, Started } from '@kestack/workbench/scenario';

export type Device = Required<BrowserHow>;

export const LAPTOP: Device = { name: 'Laptop', kind: 'Chrome' };

export const PHONE: Device = { name: 'Phone', kind: 'Safari' };

export const openOn = (
  run: Run,
  device: Device,
  website: Started,
): Promise<Page> => run.browser(website, device);
