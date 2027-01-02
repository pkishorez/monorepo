import { Effect } from 'effect';
import type { ChatFile } from '../../../../../../replica/index.ts';

const LONGEST_SMALL = 640;

const MOST_PIXELS = 16_000_000;

const HEIC = /\.hei[cf]$/i;

export const isHeic = ({
  name,
  mediaType,
}: Pick<ChatFile, 'name' | 'mediaType'>) =>
  /^image\/hei[cf]/.test(mediaType) || HEIC.test(name);

export const jpegName = (name: string) => `${name.replace(HEIC, '')}.jpg`;

const drawn = async (
  bytes: Blob,
  scaleOf: (width: number, height: number) => number,
) => {
  const picture = await createImageBitmap(bytes);
  const scale = Math.min(1, scaleOf(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('This device cannot draw a picture');
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return canvas;
};

const orNone = <A>(draw: () => Promise<A>) =>
  Effect.tryPromise(draw).pipe(Effect.orElseSucceed(() => null));

export const asJpeg = (bytes: Blob) =>
  orNone(async () => {
    const canvas = await drawn(bytes, (width, height) =>
      Math.sqrt(MOST_PIXELS / (width * height)),
    );
    return new Promise<Blob | null>((done) =>
      canvas.toBlob(done, 'image/jpeg', 0.92),
    );
  });

export const smallPicture = (bytes: Blob) =>
  bytes.type.startsWith('image/')
    ? orNone(async () => {
        const canvas = await drawn(
          bytes,
          (width, height) => LONGEST_SMALL / Math.max(width, height),
        );
        return canvas.toDataURL('image/jpeg', 0.8);
      })
    : Effect.succeed(null);
