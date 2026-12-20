export interface ShareOptions {
  readonly title?: string;
  readonly text?: string;
  readonly url?: string;
  readonly dialogTitle?: string;
}

export interface SharePlugin {
  canShare(): Promise<{ value: boolean }>;
  share(options: ShareOptions): Promise<{ activityType?: string }>;
}

export const PLUGIN_NAME = 'Share';
