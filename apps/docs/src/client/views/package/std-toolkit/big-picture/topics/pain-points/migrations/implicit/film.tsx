import type { FilmProps } from '../../../../../../../shared/big-picture/index.ts';
import {
  Arrow,
  Cross,
  Film,
  Part,
  Shake,
  Sheet,
  Slab,
  Words,
} from '../../../../../../../shared/film/index.ts';

const COLOURS = { task: 'honey', added: 'plum' } as const;
const ROWS = ['Buy milk', 'Book flights'] as const;
const READ = 240;

export function ImplicitFilm({ reached }: FilmProps) {
  const isAsking = reached('who');
  const isFailed = reached('fails') && !reached('version');
  const hasNew = reached('version');
  const hasRule = reached('how');
  const isStored = reached('stay');
  const isRead = reached('read');
  const isShaped = reached('shape');
  const isSaved = reached('two');
  return (
    <Film>
      <Part at={[isAsking ? 316 : 200, 92]} isShown={isAsking}>
        <Sheet
          size={[148, 168]}
          title={hasNew ? 'Version 2' : 'Your new app'}
        />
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
      <Part at={[isAsking ? 84 : 200, 92]}>
        <Sheet size={[148, 168]} title={hasNew ? 'Version 1' : 'An old row'} />
        <Part at={[0, 36]} isShown={isFailed}>
          <Shake when={isFailed} after={0.2}>
            <Slab
              size={[124, 42]}
              fill="rose-soft"
              isDashed
              edge="var(--rose)"
              says="Who?"
              textSize={17}
            />
          </Shake>
          <Cross at={[62, -16]} isShown={isFailed} />
        </Part>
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
