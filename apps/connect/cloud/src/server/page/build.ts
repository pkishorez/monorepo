export type PageScript = { readonly src: string } | { readonly code: string };

export interface PageBuild {
  readonly script: string;
  readonly styles: ReadonlyArray<string>;
  readonly preloads: ReadonlyArray<string>;
  readonly head: ReadonlyArray<PageScript>;
}
