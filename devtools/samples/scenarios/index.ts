import type { Sections } from '@kestack/workbench/scenario';
import connectAnMcpClient from './connect-an-mcp-client.ts';
import connectTwoApis from './connect-two-apis.ts';
import refuseStrangers from './refuse-strangers.ts';
import signInOnACli from './sign-in-on-a-cli.ts';
import signInOnAWebsite from './sign-in-on-a-website.ts';
import signOutEndsLive from './sign-out-ends-live.ts';

export default {
  'signing-in': {
    name: 'Signing in',
    about: 'One account, used on a website and on a CLI.',
    scenarios: {
      'sign-in-on-a-website': signInOnAWebsite,
      'sign-in-on-a-cli': signInOnACli,
      'sign-out-ends-live': signOutEndsLive,
    },
  },
  'other-apps': {
    name: 'Apps by someone else',
    about: 'They get what you allow, until you take it back, and nothing more.',
    scenarios: {
      'connect-an-mcp-client': connectAnMcpClient,
      'connect-two-apis': connectTwoApis,
      'refuse-strangers': refuseStrangers,
    },
  },
} satisfies Sections;
