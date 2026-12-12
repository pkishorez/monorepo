export interface Timer {
  readonly title: string;
  readonly endsAt: number;
}

export type Permission = 'granted' | 'prompt' | 'denied';

export interface LiveUpdatePlugin {
  support(): Promise<{ permission: Permission }>;
  requestPermission(): Promise<{ permission: Permission }>;
  start(timer: Timer): Promise<void>;
  end(): Promise<void>;
}

export const PLUGIN_NAME = 'LiveUpdate';
