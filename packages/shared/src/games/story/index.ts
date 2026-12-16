import { skyliftEngine } from './skylift.js';
import { galleryEngine } from './gallery.js';
import { pilgrimEngine } from './pilgrim.js';
import { undertowEngine } from './undertow.js';
import { expressEngine } from './express.js';
import { starlitEngine } from './starlit.js';
import { duetEngine } from './duet.js';
import { beaconEngine } from './beacon.js';
import { archiveEngine } from './archive.js';
import { rewindEngine } from './rewind.js';
export * from './ids.js';
export * from './types.js';
export * from './library.js';
export * from './endings.js';
export * from './rail.js';
export * from './evidence.js';
export * from './skylift.js';
export * from './gallery.js';
export * from './pilgrim.js';
export * from './undertow.js';
export * from './express.js';
export * from './starlit.js';
export * from './duet.js';
export * from './beacon.js';
export * from './archive.js';
export * from './rewind.js';

export const STORY_ENGINES: {
  skylift: typeof skyliftEngine;
  gallery: typeof galleryEngine;
  pilgrim: typeof pilgrimEngine;
  undertow: typeof undertowEngine;
  express: typeof expressEngine;
  starlit: typeof starlitEngine;
  duet: typeof duetEngine;
  beacon: typeof beaconEngine;
  archive: typeof archiveEngine;
  rewind: typeof rewindEngine;
} = {
  skylift: skyliftEngine,
  gallery: galleryEngine,
  pilgrim: pilgrimEngine,
  undertow: undertowEngine,
  express: expressEngine,
  starlit: starlitEngine,
  duet: duetEngine,
  beacon: beaconEngine,
  archive: archiveEngine,
  rewind: rewindEngine,
};
