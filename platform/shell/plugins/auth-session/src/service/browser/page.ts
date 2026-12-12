import { WebPlugin } from '@capacitor/core';
import {
  PluginError,
  type AuthSessionPlugin,
  type OpenRequest,
  type Support,
} from '../../contract/index.ts';

export class AuthSessionWeb extends WebPlugin implements AuthSessionPlugin {
  async support(): Promise<Support> {
    return { available: false };
  }

  async open(_request: OpenRequest): Promise<{ url: string }> {
    throw new PluginError(
      'Unsupported',
      'No sign-in sheet in a browser: sign in by leaving the page.',
    );
  }
}
