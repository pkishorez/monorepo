const NAME = /^[A-Za-z_$][\w$]*$/;

const isPlain = (value: object): boolean => {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

export const show = (value: unknown): string => {
  if (typeof value === 'string')
    return `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
  if (typeof value === 'bigint') return `${value}n`;
  if (Array.isArray(value)) return `[${value.map(show).join(', ')}]`;
  if (typeof value === 'object' && value !== null && isPlain(value)) {
    const fields = Object.entries(value).map(
      ([key, field]) => `${NAME.test(key) ? key : show(key)}: ${show(field)}`,
    );
    return fields.length === 0 ? '{}' : `{ ${fields.join(', ')} }`;
  }
  return String(value);
};

export const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);
