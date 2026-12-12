export interface BridgeSource {
  readonly id: string;
  readonly kind: 'window' | 'screen';
  readonly app: string;
  readonly title: string;
  readonly thumbnail: string;
  readonly icon: string | null;
}

export type BridgeFocus =
  | { readonly _tag: 'Stage' }
  | { readonly _tag: 'Control' }
  | { readonly _tag: 'Library' }
  | {
      readonly _tag: 'Window';
      readonly id: string;
      readonly app: string;
      readonly title: string;
    }
  | { readonly _tag: 'Elsewhere' };

export type BridgePermission = 'granted' | 'denied' | 'unknown';

export interface StageChoice {
  readonly id: string | null;
  readonly label: string;
}

export interface StageMenu {
  readonly onTop: boolean;
  readonly follow: boolean;
  readonly showing: string | null;
  readonly choices: ReadonlyArray<StageChoice>;
}

export type StagePick =
  | 'onTop'
  | 'follow'
  | 'hide'
  | 'end'
  | { readonly show: string | null };

export interface SlidesBridge {
  readonly deckOrigin: string;
  readonly decksDir: string;
  readonly sources: () => Promise<ReadonlyArray<BridgeSource>>;
  readonly permission: () => Promise<BridgePermission>;
  readonly openSettings: () => Promise<void>;
  readonly onFocus: (listener: (focus: BridgeFocus) => void) => () => void;
  readonly openControl: (deck: string | null) => Promise<void>;
  readonly openStage: (deck: string | null) => Promise<void>;
  readonly closeStage: () => Promise<void>;
  readonly fitStage: (size: { width: number; height: number }) => Promise<void>;
  readonly moveStage: (point: { x: number; y: number }) => void;
  readonly openLibrary: () => Promise<void>;
  readonly pinStage: (onTop: boolean) => Promise<void>;
  readonly showStage: (visible: boolean) => Promise<void>;
  readonly onStageOpen: (listener: (open: boolean) => void) => () => void;
  readonly describeStage: (menu: StageMenu) => Promise<void>;
  readonly onStagePick: (listener: (pick: StagePick) => void) => () => void;
  readonly reveal: (path: string) => Promise<void>;
  readonly copy: (text: string) => Promise<void>;
}

export const CHANNEL = {
  sources: 'slides:sources',
  permission: 'slides:permission',
  openSettings: 'slides:open-settings',
  focus: 'slides:focus',
  openControl: 'slides:open-control',
  openStage: 'slides:open-stage',
  closeStage: 'slides:close-stage',
  fitStage: 'slides:fit-stage',
  moveStage: 'slides:move-stage',
  openLibrary: 'slides:open-library',
  pinStage: 'slides:pin-stage',
  showStage: 'slides:show-stage',
  stageOpen: 'slides:stage-open',
  describeStage: 'slides:describe-stage',
  stagePick: 'slides:stage-pick',
  reveal: 'slides:reveal',
  copy: 'slides:copy',
} as const;

export const DECKS_SWITCH = '--slides-decks=';
