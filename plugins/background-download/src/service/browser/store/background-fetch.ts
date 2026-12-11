export interface BackgroundFetchRecord {
  readonly request: Request;
  readonly responseReady: Promise<Response>;
}

export interface BackgroundFetchRegistration extends EventTarget {
  readonly id: string;
  readonly downloaded: number;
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

export const PING = 'kestack-background-download/ping';
