import { WebPlugin } from '@capacitor/core';
import {
  PluginError,
  type Installed,
  type LocalPagesPlugin,
  type Page,
  type Support,
} from '../../contract/index.ts';

const refuse = (): never => {
  throw new PluginError(
    'Unsupported',
    'A browser cannot serve pages from disk: load them from their own site.',
  );
};

export class LocalPagesWeb extends WebPlugin implements LocalPagesPlugin {
  async support(): Promise<Support> {
    return { available: false };
  }

  async install(): Promise<Installed> {
    return refuse();
  }

  async list(): Promise<{ pages: Page[] }> {
    return refuse();
  }

  async remove(): Promise<void> {
    return refuse();
  }

  async urlFor(): Promise<{ url: string }> {
    return refuse();
  }

  async useHub(): Promise<void> {
    return refuse();
  }

  async resetHub(): Promise<void> {
    return refuse();
  }

  async shown(): Promise<void> {
    return refuse();
  }
}
