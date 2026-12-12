/** Where static pages are kept, by a key Start makes from the build id and the URL. */
export interface PageCache {
  readonly match: (key: Request) => Promise<Response | undefined>;
  readonly put: (key: Request, response: Response) => Promise<void>;
}

/** What a platform hands Start with each request. */
export interface Host {
  /** Its bindings and secrets: what the Loaders' Layers are made from. */
  readonly env: unknown;
  /** Where static pages are kept; with none, every page is drawn. */
  readonly cache?: PageCache;
  /**
   * A file the build wrote beside the client's, by its path from the site's
   * root, or nothing if there is none: how the server reads the Data, each
   * static place's answer.
   *
   * With none, a static Loader runs when asked.
   */
  readonly files?: (path: string) => Promise<Response | undefined>;
}

/** What Start answers requests with, on any platform. */
export interface Handler {
  readonly fetch: (request: Request, host: Host) => Promise<Response>;
}

/** What the Vite plugin needs to know of a platform to build for it. */
export interface Platform {
  readonly name: string;
  /** The conditions the server build resolves its dependencies with. */
  readonly conditions: ReadonlyArray<string>;
  /**
   * The adapter function the server entry wraps Start's `Handler` in, by
   * module and export: the entry default-exports `serve(handler)`.
   */
  readonly serve: { readonly from: string; readonly name: string };
  /** Vite config the platform adds to the app's, as `nitro()` hands Nitro's plugin its preset. */
  readonly config?: Readonly<Record<string, unknown>>;
  /**
   * What the platform's host must be told of the files the build wrote,
   * as lines to add to a file of its own beside them, by that file's
   * name: Cloudflare's `_headers`, which says the Static Data never changes.
   */
  readonly files?: (written: {
    /** Where the build kept the Static Data: `/_kabuki/data/<build>`. */
    readonly data: string;
  }) => Readonly<Record<string, string>>;
}
