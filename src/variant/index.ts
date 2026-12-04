/**
 * THE ONE PLACE a variant plugs in.
 *
 * A variant repo replaces this import with its own variant file. Everything else
 * (engine, bots, table, setup screen, rules panel, saved data, offline cache)
 * reads the active variant from here. See VARIANT_GUIDE.md.
 */
import { communistPoker } from './communist';
import type { Variant } from './types';

export const VARIANT: Variant = communistPoker;

export type { Variant } from './types';
