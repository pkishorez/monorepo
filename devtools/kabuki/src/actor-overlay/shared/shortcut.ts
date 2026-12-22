export interface Keys {
  readonly key: string;
  readonly mod: boolean;
  readonly ctrl: boolean;
  readonly meta: boolean;
  readonly alt: boolean;
  readonly shift: boolean;
}

export interface Press {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
}

const NAMES: Readonly<Record<string, keyof Omit<Keys, 'key'>>> = {
  mod: 'mod',
  ctrl: 'ctrl',
  control: 'ctrl',
  meta: 'meta',
  cmd: 'meta',
  command: 'meta',
  alt: 'alt',
  option: 'alt',
  shift: 'shift',
};

export const shortcutKeys = (shortcut: string): Keys | null => {
  const parts = shortcut
    .toLowerCase()
    .split(/\+(?=.)/)
    .map((part) => part.trim());
  const key = parts.at(-1);
  if (key === undefined || key === '') return null;
  const keys = {
    key,
    mod: false,
    ctrl: false,
    meta: false,
    alt: false,
    shift: false,
  };
  for (const part of parts.slice(0, -1)) {
    const name = NAMES[part];
    if (name === undefined) return null;
    keys[name] = true;
  }
  return keys;
};

export const isPressed = (keys: Keys, press: Press): boolean =>
  press.key.toLowerCase() === keys.key &&
  (keys.mod
    ? press.ctrlKey || press.metaKey
    : press.ctrlKey === keys.ctrl && press.metaKey === keys.meta) &&
  press.altKey === keys.alt &&
  press.shiftKey === keys.shift;
