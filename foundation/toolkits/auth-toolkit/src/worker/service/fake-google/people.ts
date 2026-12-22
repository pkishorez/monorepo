const DOMAIN = '@kestack.test';
const NAME = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;

export const NAME_LENGTH = 40;

export const FAMILIAR = ['ada', 'ben'];

export interface Person {
  readonly id: string;
  readonly key: string;
  readonly email: string;
  readonly name: string;
}

export const personNamed = (given: string): Person | undefined => {
  const lower = given.trim().toLowerCase();
  const key = (
    lower.endsWith(DOMAIN) ? lower.slice(0, -DOMAIN.length) : lower
  ).replace(/\s+/g, '.');
  if (key.length > NAME_LENGTH || !NAME.test(key)) return undefined;
  return {
    id: `fake-${key}`,
    key,
    email: `${key}${DOMAIN}`,
    name: key
      .split(/[._-]/)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' '),
  };
};
