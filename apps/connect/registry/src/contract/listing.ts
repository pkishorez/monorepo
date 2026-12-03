import { Schema } from 'effect';
import {
  PluginHash,
  PluginName,
  type PluginPackage,
  UI_FILE,
  UI_HTML_FILE,
} from '@kestack/connect-plugin';
import { Version } from '@kestack/connect-plugin/release-log';

export const Listing = Schema.Struct({
  name: PluginName,
  about: Schema.String,
  mcp: Schema.Boolean,
  hash: PluginHash,
  minConnect: Version,
  ui: Schema.Struct({
    component: Schema.Boolean,
    html: Schema.Boolean,
  }),
});
export type Listing = typeof Listing.Type;

export const Listings = Schema.Array(Listing);
export type Listings = typeof Listings.Type;

export const ListingsJson = Schema.fromJsonString(Listings);

export const listingOf = (pkg: PluginPackage, hash: string): Listing => ({
  name: pkg.name,
  about: pkg.about,
  mcp: pkg.mcp,
  hash,
  minConnect: pkg.minConnect,
  ui: {
    component: pkg.files[UI_FILE] !== undefined,
    html: pkg.files[UI_HTML_FILE] !== undefined,
  },
});

export const byName = (listings: Iterable<Listing>): Listings =>
  [...listings].sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );

export const sameListings = (a: Listings, b: Listings) =>
  a.length === b.length &&
  a.every(
    (listing, at) =>
      listing.name === b[at]!.name && listing.hash === b[at]!.hash,
  );
