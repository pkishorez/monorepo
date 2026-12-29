import type { CnFunction } from 'cn';
import { createCn } from 'cn/config';
import { CORNERS } from '../corners/index.ts';
import { CONTROL_TEXT, SIZES } from '../density/index.ts';
import { ELEVATIONS } from '../depth/index.ts';
import { TEXT_ROLES } from '../type/index.ts';

export const cn: CnFunction = createCn({
  extend: {
    theme: {
      text: [...TEXT_ROLES.map((role) => role.name), CONTROL_TEXT.name],
      spacing: SIZES.map((size) => size.name),
      radius: CORNERS.map((corner) => corner.name),
      shadow: ELEVATIONS.map((elevation) => elevation.name),
    },
  },
});
