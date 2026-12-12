export interface Timer {
  readonly title: string;
  readonly endsAt: number;
}

export interface DeskIslandPlugin {
  start(timer: Timer): Promise<void>;
  end(): Promise<void>;
}

export const PLUGIN_NAME = 'DeskIsland';
