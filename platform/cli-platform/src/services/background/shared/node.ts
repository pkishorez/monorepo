import type { Wanted } from '../../downloads/contract/index.ts';

const VERSION = 'v24.18.0';

const SHA256: { readonly [computer: string]: string } = {
  'darwin-arm64':
    'e1a97e14c99c803e96c7339403282ea05a499c32f8d83defe9ef5ec66f979ed1',
  'darwin-x64':
    'dfd0dbd3e721503434df7b7205e719f61b3a3a31b2bcf9729b8b91fea240f080',
  'linux-arm64':
    '6b4484c2190274175df9aa8f28e2d758a819cb1c1fe6ab481e2f95b463ab8508',
  'linux-x64':
    '783130984963db7ba9cbd01089eaf2c2efb055c7c1693c943174b967b3050cb8',
};

export const nodeFor = (
  computer: string,
): (Wanted & { readonly inside: string }) | null => {
  const sha256 = SHA256[computer];
  if (sha256 === undefined) return null;
  const folder = `node-${VERSION}-${computer}`;
  return {
    name: `node-${VERSION}`,
    url: `https://nodejs.org/dist/${VERSION}/${folder}.tar.gz`,
    sha256,
    inside: `${folder}/bin/node`,
  };
};
