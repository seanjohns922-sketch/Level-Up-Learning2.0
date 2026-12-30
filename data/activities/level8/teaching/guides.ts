import type {Level8Realm} from '@/lib/level8-config';
import {numberTeaching} from './number';
import {measurementTeaching} from './measurement';
import {spaceTeaching} from './space';
import {patternTeaching} from './pattern';
import {statisticsTeaching} from './statistics';
import {chanceTeaching} from './chance';
import type {TeachingGuide} from './shared';
/** Every Level 8 skill guide, by realm, week and lesson. Kept apart from the question generators so they can read it. */
export const LEVEL8_TEACHING = {
  number: numberTeaching, measurement: measurementTeaching, space: spaceTeaching,
  pattern: patternTeaching, statistics: statisticsTeaching, chance: chanceTeaching,
} satisfies Record<Level8Realm, TeachingGuide[][]>;
