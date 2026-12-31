import { type Film, HEIGHT, type Script } from '../../shared/player/index.ts';
import { boxesIn, piecesFor } from './pieces.ts';
import { inShort } from './scenes/in-short.ts';
import { theIndexes } from './scenes/indexes.ts';
import { theMigrations } from './scenes/migrations.ts';
import { theNewFields } from './scenes/new-fields.ts';
import { theTable } from './scenes/one-table.ts';
import { theSnapshots } from './scenes/snapshots.ts';
import { theIdea } from './scenes/the-idea.ts';
import told from './script.json' with { type: 'json' };
import { toScenes } from './telling.ts';
import voice from './voice.m4a?url';

const script = told as unknown as Script;

const scenes: Film['scenes'] = ({ sans }) => {
  const pieces = piecesFor(sans);
  const moments = [
    theIdea(pieces),
    theTable(pieces),
    theIndexes(pieces),
    theNewFields(pieces),
    theMigrations(),
    theSnapshots(pieces),
    inShort(pieces),
  ].flat();
  return [
    { at: -1, boxes: boxesIn(pieces.logo(HEIGHT / 2, 46)), into: {} },
    ...toScenes(moments, script.lines),
  ];
};

export const bigPicture: Film = { script, voice, scenes };
