/**
 * The raw Capacitor plugin: what the native code and the web implementation
 * both answer, in plain JSON. App code never sees it; the service wraps it.
 */

/** `available: false` means there is no sign-in sheet here: sign in by leaving the page. */
export interface Support {
  readonly available: boolean;
}

export interface OpenRequest {
  /** The page to open in the sheet, absolute. */
  readonly url: string;
  /** The custom URL scheme the sign-in ends on, such as `app.kishore.hybrid`. */
  readonly scheme: string;
}

/** Why a call failed. Native code rejects with one of these as the error code. */
export type Reason = 'Unsupported' | 'Cancelled' | 'Failed';

const REASONS: ReadonlyArray<Reason> = ['Unsupported', 'Cancelled', 'Failed'];

/** The plugin's methods, as `registerPlugin('AuthSession')` returns them. */
export interface AuthSessionPlugin {
  support(): Promise<Support>;
  /** Resolves with the full callback URL, query included. */
  open(request: OpenRequest): Promise<{ url: string }>;
}

/** The Capacitor plugin name, also the iOS and Android class's `jsName`. */
export const PLUGIN_NAME = 'AuthSession';

/** How the web implementation rejects: the same shape Capacitor gives native rejections. */
export class PluginError extends Error {
  constructor(
    readonly code: Reason,
    message: string,
  ) {
    super(message);
    this.name = 'PluginError';
  }
}

/** The reason carried by any rejection: web or native. Unknown codes are `Failed`. */
export const reasonOf = (error: unknown): Reason => {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? (error as { code: unknown }).code
      : undefined;
  return REASONS.find((reason) => reason === code) ?? 'Failed';
};
