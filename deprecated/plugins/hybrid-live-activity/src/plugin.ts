export interface Timer {
  readonly title: string;
  readonly endsAt: number;
}

export interface LiveActivityPlugin {
  support(): Promise<{ enabled: boolean; tooOld?: boolean }>;
  start(timer: Timer): Promise<void>;
  end(): Promise<void>;
}

export const PLUGIN_NAME = 'LiveActivity';
