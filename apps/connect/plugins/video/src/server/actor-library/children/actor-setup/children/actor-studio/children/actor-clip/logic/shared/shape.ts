import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ConnectServerHost } from '@kestack/connect-plugin';
import { Disk } from '../../../../../../../../../services/disk/contract/index.ts';
import { Media } from '../../../../../../../../../services/media/contract/index.ts';
import { Library } from '../../../../../../../../capabilities/library/contract/index.ts';
import { Lanes } from '../../../../capabilities/lanes/contract/index.ts';

const Cut = { id: Schema.String, n: Schema.Int };

export const ClipShape = Actor.define('Clip', {
  description:
    'One cut of a made video played as a short clip, made once in the heavy lane, behind whatever heavy step runs',
  requires: [Library, Lanes, Disk, Media, ConnectServerHost],
  input: Cut,
  model: Cut,
});
