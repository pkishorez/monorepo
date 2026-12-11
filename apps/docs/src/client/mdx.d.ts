declare module '*.mdx' {
  export const headings: ReadonlyArray<{
    readonly id: string;
    readonly title: string;
    readonly depth: 2 | 3;
  }>;
}

declare module '*.md' {
  export const headings: ReadonlyArray<{
    readonly id: string;
    readonly title: string;
    readonly depth: 2 | 3;
  }>;
}
