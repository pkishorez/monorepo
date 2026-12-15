import { Option, Schema } from 'effect';
import { SHELL_BRAND_ID } from '../../../shared/index.ts';
import { Brand } from './schemas.ts';

const decode = Schema.decodeUnknownOption(Schema.fromJsonString(Brand));

let brandCache: Brand | null | undefined;

export const shellBrand = (): Brand | null => {
  if (brandCache !== undefined) return brandCache;
  if (typeof document === 'undefined') return null;
  const text = document.getElementById(SHELL_BRAND_ID)?.textContent ?? '';
  brandCache = Option.getOrNull(decode(text));
  return brandCache;
};
