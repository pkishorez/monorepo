import type { FilmProps } from '../../../../../../../../../shared/big-picture/index.ts';
import {
  Arrow,
  Film,
  Part,
  Sheet,
  Slab,
  Words,
} from '../../../../../../../../../shared/film/index.ts';

const COLOURS = { task: 'honey', added: 'plum' } as const;
const ROWS = ['Buy milk', 'Book flights'] as const;
const READ = 240;

export function EvolutionFilm({ reached }: FilmProps) {
  const hasNew = reached('version');
  const hasRule = reached('how');
  const isStored = reached('stay');
  const isRead = reached('read');
  const isShaped = reached('shape');
  const isSaved = reached('two');
  return (
    <Film>
      <Part at={[hasNew ? 316 : 200, 92]} isShown={hasNew}>
        <Sheet size={[148, 168]} title="Version 2" />
        <Part at={[0, -18]}>
          <Slab
            size={[124, 42]}
            fill={COLOURS.task}
            says="Title"
            textSize={17}
          />
        </Part>
        <Part at={[0, 36]}>
          <Slab
            size={[124, 42]}
            fill={COLOURS.added}
            says="Who"
            textSize={17}
          />
        </Part>
      </Part>
      <Part at={[hasNew ? 84 : 200, 92]}>
        <Sheet size={[148, 168]} title="Version 1" />
        <Part at={[0, -18]}>
          <Slab
            size={[124, 42]}
            fill={COLOURS.task}
            says="Title"
            textSize={17}
          />
        </Part>
      </Part>
      <Arrow from={[164, 74]} to={[234, 74]} isShown={hasRule && !isStored} />
      <Part at={[200, 128]} isShown={hasRule}>
        <Words size={15}>Who =</Words>
        <Words at={[0, 20]} size={15}>
          nobody
        </Words>
      </Part>
      <Part at={[96, 250]} isShown={isStored}>
        <Sheet size={[180, 132]} title="Saved" />
      </Part>
      {ROWS.map((name, i) => {
        const isMine = i === 0;
        const isNowTwo = isSaved && isMine;
        return (
          <Part
            key={name}
            at={[96, READ + i * 44]}
            isShown={isStored}
            isQuiet={isRead && !isMine}
            after={i * 0.1}
          >
            <Part at={[-64, 0]}>
              <Slab
                size={[32, 36]}
                fill={isNowTwo ? COLOURS.added : 'card'}
                says={isNowTwo ? '2' : '1'}
                textSize={17}
              />
            </Part>
            <Part at={[20, 0]}>
              <Slab
                size={[128, 36]}
                fill={COLOURS.task}
                says={name}
                textSize={16}
              />
            </Part>
          </Part>
        );
      })}
      <Part at={[316, 206]} isShown={isRead}>
        <Words size={16}>{isSaved ? 'Saved again' : 'In your app'}</Words>
      </Part>
      <Part at={[isRead ? 316 : 116, READ + 6]} isShown={isRead}>
        <Slab
          size={[148, 42]}
          fill={COLOURS.task}
          says="Buy milk"
          textSize={17}
        />
      </Part>
      <Part at={isShaped ? [316, READ + 54] : [200, 148]} isShown={isShaped}>
        <Slab
          size={[148, 42]}
          fill={COLOURS.added}
          says="Nobody"
          textSize={17}
        />
      </Part>
    </Film>
  );
}
