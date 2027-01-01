import type { Said } from '../../contract/index.ts';

export type Request =
  | { readonly program: string }
  | {
      readonly pcm: Int16Array<ArrayBuffer>;
      readonly isFirst: boolean;
      readonly isLast: boolean;
    };

export type Reply =
  | Said
  | { readonly preparing: number | null }
  | { readonly error: string };
