const LONGEST_SIDE = 2000;

const textAt = (data: Uint8Array, at: number, length: number) =>
  String.fromCharCode(...data.subarray(at, at + length));

const sizeOfJpeg = (view: DataView) => {
  let at = 2;
  while (at + 9 <= view.byteLength && view.getUint8(at) === 0xff) {
    const marker = view.getUint8(at + 1);
    const isSize =
      marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isSize)
      return { width: view.getUint16(at + 7), height: view.getUint16(at + 5) };
    at += marker === 0xff ? 1 : 2 + view.getUint16(at + 2);
  }
  return null;
};

const sizeOfWebp = (data: Uint8Array, view: DataView) => {
  const three = (at: number) =>
    view.getUint16(at, true) + view.getUint8(at + 2) * 0x10000;
  switch (textAt(data, 12, 4)) {
    case 'VP8X':
      return { width: three(24) + 1, height: three(27) + 1 };
    case 'VP8L': {
      const bits = view.getUint32(21, true);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >> 14) & 0x3fff) + 1,
      };
    }
    case 'VP8 ':
      return {
        width: view.getUint16(26, true) & 0x3fff,
        height: view.getUint16(28, true) & 0x3fff,
      };
    default:
      return null;
  }
};

const endsWith = (data: Uint8Array, ending: string) =>
  textAt(data, data.length - ending.length, ending.length) === ending;

const isWhole = (data: Uint8Array, mediaType: string) => {
  switch (mediaType) {
    case 'image/png':
      return endsWith(data, 'IEND\xae\x42\x60\x82');
    case 'image/jpeg':
      return endsWith(data, '\xff\xd9');
    case 'image/gif':
      return endsWith(data, ';');
    default:
      return (
        new DataView(data.buffer, data.byteOffset).getUint32(4, true) + 8 <=
        data.length
      );
  }
};

const looked = (data: Uint8Array) => {
  if (data.length < 30) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (textAt(data, 0, 8) === '\x89PNG\r\n\x1a\n')
    return {
      mediaType: 'image/png',
      size: { width: view.getUint32(16), height: view.getUint32(20) },
    };
  if (/^GIF8[79]a$/.test(textAt(data, 0, 6)))
    return {
      mediaType: 'image/gif',
      size: { width: view.getUint16(6, true), height: view.getUint16(8, true) },
    };
  if (textAt(data, 0, 3) === '\xff\xd8\xff')
    return { mediaType: 'image/jpeg', size: sizeOfJpeg(view) };
  if (textAt(data, 0, 4) === 'RIFF' && textAt(data, 8, 4) === 'WEBP')
    return { mediaType: 'image/webp', size: sizeOfWebp(data, view) };
  return null;
};

export const pictureTypeOf = (data: Uint8Array) => {
  const found = looked(data);
  if (found === null || found.size === null) return null;
  if (!isWhole(data, found.mediaType)) return null;
  const { width, height } = found.size;
  return Math.min(width, height) > 0 && Math.max(width, height) <= LONGEST_SIDE
    ? found.mediaType
    : null;
};
