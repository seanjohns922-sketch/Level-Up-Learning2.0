import type {Level8Realm} from '@/lib/level8-config';
import {level8Question} from '../questions';
import {LEVEL8_TEACHING} from './guides';
import type {Level8Question} from '../shared';
export {LEVEL8_TEACHING};

export function level8TeachingGuide(realm: Level8Realm, week: number, lesson: number) {
  const teaching = LEVEL8_TEACHING[realm][week - 1]?.[lesson - 1];
  if (!teaching) throw new Error(`Missing Level 8 teaching guide: ${realm}/${week}/${lesson}`);
  // Fixed, reviewed examples never rotate with a student's question seed.
  // Replacement examples have their own wording and answer; do not attach an
  // unrelated generated diagram or assessment answer spec to them.
  const example: Pick<Level8Question, 'prompt' | 'answer'> & Partial<Level8Question> & { unit?: string } = teaching.example ?? level8Question(realm, week, lesson, 7007);
  return { ...teaching, example };
}
