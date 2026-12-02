export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export type Provider =
  | 'firstParty'
  | 'bedrock'
  | 'vertex'
  | 'foundry'
  | 'anthropicAws'
  | 'anthropicGoogleCloud'
  | 'mantle'
  | 'gateway';

export interface Account {
  readonly email: string | null;
  readonly organization: string | null;
  readonly plan: string | null;
  readonly provider: Provider | null;
  readonly apiKey: string | null;
}

export interface Model {
  readonly id: string;
  readonly model: string;
  readonly name: string;
  readonly description: string;
  readonly efforts: ReadonlyArray<Effort>;
  readonly adaptiveThinking: boolean;
  readonly fastMode: boolean;
  readonly autoMode: boolean;
}

export interface Command {
  readonly name: string;
  readonly description: string;
  readonly argumentHint: string | null;
  readonly aliases: ReadonlyArray<string>;
  readonly builtin: boolean;
}

export interface Agent {
  readonly name: string;
  readonly description: string;
  readonly model: string | null;
}

export type WindowKind =
  | 'session'
  | 'weekly'
  | 'weeklyOpus'
  | 'weeklySonnet'
  | 'weeklyOauthApps'
  | 'weeklyModel';

export interface Window {
  readonly kind: WindowKind;
  readonly model: string | null;
  readonly used: number;
  readonly resetsAt: Date;
}

export interface Extra {
  readonly enabled: boolean;
  readonly used: number | null;
  readonly limit: number | null;
  readonly currency: string | null;
}

export interface Limits {
  readonly available: boolean;
  readonly windows: ReadonlyArray<Window>;
  readonly extra: Extra | null;
}

export interface About {
  readonly account: Account;
  readonly version: string | null;
  readonly models: ReadonlyArray<Model>;
  readonly commands: ReadonlyArray<Command>;
  readonly agents: ReadonlyArray<Agent>;
  readonly limits: Limits;
}
