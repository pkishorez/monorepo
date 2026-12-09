/**
 * The parts of the Background Fetch API this package uses. TypeScript's DOM
 * library has none of it, and only Chromium browsers ship it.
 */
export interface BackgroundFetchRecord {
  readonly request: Request;
  readonly responseReady: Promise<Response>;
}

export interface BackgroundFetchRegistration extends EventTarget {
  readonly id: string;
  readonly downloaded: number;
  /** 0 when unknown. */
  readonly downloadTotal: number;
  readonly result: '' | 'success' | 'failure';
  readonly failureReason:
    | ''
    | 'aborted'
    | 'bad-status'
    | 'fetch-error'
    | 'quota-exceeded'
    | 'download-total-exceeded';
  abort(): Promise<boolean>;
  matchAll(): Promise<ReadonlyArray<BackgroundFetchRecord>>;
}

export interface BackgroundFetchManager {
  fetch(
    id: string,
    requests: ReadonlyArray<Request>,
    options?: { title?: string; downloadTotal?: number },
  ): Promise<BackgroundFetchRegistration>;
  get(id: string): Promise<BackgroundFetchRegistration | undefined>;
  getIds(): Promise<ReadonlyArray<string>>;
}

/** What the page sends the worker to learn whether this plugin runs in it. */
export const PING = 'kestack-background-download/ping';
