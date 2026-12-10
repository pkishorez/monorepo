import { contextBridge, ipcRenderer } from 'electron';
import {
  CHANNEL,
  DECKS_SWITCH,
  type BridgeFocus,
  type StagePick,
  type SlidesBridge,
} from './bridge.ts';

const listen = <A>(channel: string, listener: (value: A) => void) => {
  const heard = (_event: unknown, value: A) => listener(value);
  ipcRenderer.on(channel, heard);
  return () => {
    ipcRenderer.removeListener(channel, heard);
  };
};

const decks = JSON.parse(
  decodeURIComponent(
    process.argv
      .find((each) => each.startsWith(DECKS_SWITCH))
      ?.slice(DECKS_SWITCH.length) ?? '%7B%7D',
  ),
) as { origin?: string; root?: string };

const bridge: SlidesBridge = {
  deckOrigin: decks.origin ?? '',
  decksDir: decks.root ?? '',
  sources: () => ipcRenderer.invoke(CHANNEL.sources),
  permission: () => ipcRenderer.invoke(CHANNEL.permission),
  openSettings: () => ipcRenderer.invoke(CHANNEL.openSettings),
  onFocus: (listener) => listen<BridgeFocus>(CHANNEL.focus, listener),
  openControl: (deck) => ipcRenderer.invoke(CHANNEL.openControl, deck),
  openStage: (deck) => ipcRenderer.invoke(CHANNEL.openStage, deck),
  closeStage: () => ipcRenderer.invoke(CHANNEL.closeStage),
  fitStage: (size) => ipcRenderer.invoke(CHANNEL.fitStage, size),
  moveStage: (point) => ipcRenderer.send(CHANNEL.moveStage, point),
  openLibrary: () => ipcRenderer.invoke(CHANNEL.openLibrary),
  pinStage: (onTop) => ipcRenderer.invoke(CHANNEL.pinStage, onTop),
  showStage: (visible) => ipcRenderer.invoke(CHANNEL.showStage, visible),
  onStageOpen: (listener) => listen<boolean>(CHANNEL.stageOpen, listener),
  describeStage: (menu) => ipcRenderer.invoke(CHANNEL.describeStage, menu),
  onStagePick: (listener) => listen<StagePick>(CHANNEL.stagePick, listener),
  reveal: (path) => ipcRenderer.invoke(CHANNEL.reveal, path),
  copy: (text) => ipcRenderer.invoke(CHANNEL.copy, text),
};

contextBridge.exposeInMainWorld('slides', bridge);
