import { WebPlugin } from '@capacitor/core';
import {
  PluginError,
  type AuthSessionPlugin,
  type OpenRequest,
  type Support,
} from '../../contract/index.ts';

/**
 * The AuthSession plugin in a browser or PWA. A browser has no sign-in sheet
 * a page can read the result of, and needs none: the app signs in by leaving
 * the page and coming back. So it says so, rather than opening a popup and
 * pretending.
 */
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
