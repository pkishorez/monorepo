export type KeyPart = string | number;

export type KeyReader = (component: string) => KeyPart | undefined;

const isKeyPart = (value: unknown): value is KeyPart =>
  typeof value === 'string' ||
  (typeof value === 'number' && Number.isFinite(value));

export const readKeyPath = (
  value: unknown,
  path: string,
): KeyPart | undefined => {
  let current = value;
  for (const segment of path.split('.')) {
    if (current === null || typeof current !== 'object') return undefined;
    if (!Object.hasOwn(current, segment)) return undefined;
    current = (current as Record<string, unknown>)[segment];
  }
  return isKeyPart(current) ? current : undefined;
};

export const valueReader =
  (value: object, updated?: string): KeyReader =>
  (component) =>
    component === '_u' ? updated : readKeyPath(value, component);

export const recordReader =
  (record: Readonly<Record<string, unknown>>): KeyReader =>
  (component) => {
    const part = Object.hasOwn(record, component)
      ? record[component]
      : undefined;
    return isKeyPart(part) ? part : undefined;
  };

const SIGN = 1n << 63n;
const MASK = (1n << 64n) - 1n;

const encodeNumber = (value: number): string => {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value === 0 ? 0 : value);
  const bits = view.getBigUint64(0);
  const ordered = bits & SIGN ? ~bits & MASK : bits | SIGN;
  return ordered.toString(16).padStart(16, '0');
};

export const encodeKeyPart = (part: KeyPart): string =>
  typeof part === 'string' ? part : encodeNumber(part);
