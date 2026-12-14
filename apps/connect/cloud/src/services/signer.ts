import {
  type FileLink,
  LINK_MAX_AGE,
  readFileLink,
  signChatCredential,
  signCredential,
  signFileLink,
  verifyFileLink,
} from '@kestack/connect-cloud-contract/forward';
import type { TunnelComputer } from './forwarder.js';

export interface ChatAbout {
  readonly user: string;
  readonly plugin: string;
  readonly target: string;
}

export const signerOver = (options: {
  readonly linkKey: string;
  readonly now: () => number;
}) => ({
  credential: (
    computer: TunnelComputer,
    user: string,
    plugin: string,
    at: number,
  ) =>
    signCredential(computer.key, {
      user,
      computer: computer.id,
      plugin,
      at,
    }),
  chatCredential: (computer: TunnelComputer, about: ChatAbout, at: number) =>
    signChatCredential(computer.key, { ...about, computer: computer.id, at }),
  link: async (link: Omit<FileLink, 'until'>) => {
    const until = options.now() + LINK_MAX_AGE;
    return {
      token: await signFileLink(options.linkKey, { ...link, until }),
      until,
    };
  },
  claimed: readFileLink,
  verified: (token: string) =>
    verifyFileLink(options.linkKey, token, options.now()),
});

export type Signer = ReturnType<typeof signerOver>;
