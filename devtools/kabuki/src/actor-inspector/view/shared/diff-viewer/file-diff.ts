export interface DiffLine {
  readonly kind: 'context' | 'added' | 'removed';
  readonly content: string;
  readonly oldNumber?: number | undefined;
  readonly newNumber?: number | undefined;
}

export interface DiffHunk {
  readonly header: string;
  readonly oldStart: number;
  readonly newStart: number;
  readonly lines: readonly DiffLine[];
}

export interface FileDiff {
  readonly path: string;
  readonly hunks: readonly DiffHunk[];
}
