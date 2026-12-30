import type { Page } from 'playwright-core';
import type { Run, Started } from '@kestack/workbench/scenario';

export interface Device {
  readonly name: string;
  readonly size: { readonly width: number; readonly height: number };
}

export const LAPTOP: Device = {
  name: 'Laptop',
  size: { width: 1280, height: 800 },
};

export const PHONE: Device = {
  name: 'Phone',
  size: { width: 390, height: 844 },
};

export const openOn = async (
  run: Run,
  device: Device,
  website: Started,
): Promise<Page> => {
  const page = await run.browser(website, device.name);
  await page.setViewportSize(device.size);
  return page;
};
