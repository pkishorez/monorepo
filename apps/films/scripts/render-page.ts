import {
  lightTheme,
  loadFonts,
  makeStage,
  darkTheme,
  saveVideo,
  writeScore,
} from '@kestack/film-toolkit';
import '@kestack/web-platform/ui/styles.css';
import { FILMS } from '../films/index.ts';
import recordings from '../films/voice.json';

const download = (blob: Blob, name: string) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
};

const drawSheet = async (
  stage: ReturnType<typeof makeStage>,
  [from, to]: readonly [number, number],
  count: number,
) => {
  const { width, height } = stage.canvas;
  const across = width > height ? 4 : 8;
  const [w, h] = [
    1920 / across,
    Math.round((1920 / across) * (height / width)),
  ];
  const sheet = new OffscreenCanvas(across * w, Math.ceil(count / across) * h);
  const pen = sheet.getContext('2d');
  if (!pen) throw new Error('This browser gives no 2D canvas');
  pen.font = '16px monospace';
  for (let i = 0; i < count; i += 1) {
    const t = from + ((to - from) * i) / (count - 1);
    await stage.settle(t);
    stage.drawFinished(t, 4);
    const [x, y] = [(i % across) * w, Math.floor(i / across) * h];
    pen.drawImage(stage.canvas, x, y, w, h);
    pen.fillStyle = '#eb4e45';
    pen.fillText(`${t.toFixed(1)} s`, x + 10, y + 22);
  }
  return sheet.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
};

const drawStill = async (stage: ReturnType<typeof makeStage>, t: number) => {
  await stage.settle(t);
  stage.drawFinished(t, 16);
  return new Promise<Blob>((done, failed) => {
    stage.canvas.toBlob(
      (blob) => (blob ? done(blob) : failed(new Error('No picture came out'))),
      'image/jpeg',
      0.92,
    );
  });
};

const run = async () => {
  const ask = new URLSearchParams(location.search);
  const name = ask.get('film') ?? '';
  const film = FILMS[name];
  if (!film) throw new Error(`No film is called "${name}"`);
  const theme = ask.get('theme') === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset['uiTheme'] = theme;
  document.documentElement.style.colorScheme = theme;
  await loadFonts();
  const score = writeScore(film, { recordings });
  const short = Number(ask.get('short') ?? 720);
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  const stage = makeStage(score, {
    canvas,
    width: Math.round(short * Math.max(1, score.ratio)),
    height: Math.round(short * Math.max(1, 1 / score.ratio)),
    theme: theme === 'dark' ? darkTheme : lightTheme,
  });
  const sheet = Number(ask.get('sheet') ?? 0);
  const at = ask.get('at');
  if (at !== null) download(await drawStill(stage, Number(at)), `${name}.jpg`);
  else if (sheet > 1)
    download(
      await drawSheet(
        stage,
        [Number(ask.get('from') ?? 0), Number(ask.get('to') ?? score.seconds)],
        sheet,
      ),
      `${name}.jpg`,
    );
  else
    download(
      await saveVideo(score, stage, {
        samples: Number(ask.get('samples') ?? 4),
        fps: Number(ask.get('fps') ?? 60),
        onProgress: (share) => {
          document.title = `${Math.floor(share * 100)} %`;
        },
      }),
      `${name}.mp4`,
    );
};

void run();
