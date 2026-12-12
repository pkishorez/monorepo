export type ChangeStatus = 'added' | 'modified' | 'deleted';

export interface Branch {
  readonly name: string;
  readonly remote: boolean;
  readonly current: boolean;
}
