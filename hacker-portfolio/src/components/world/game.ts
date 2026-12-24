/** Points, medals and ranks, kept in the visitor's own browser, one score per map. */
import { SKILLS } from '@/data/town';
import { QUIZ } from '@/data/quiz';
import { BUGS, medals } from '@/world/hunt';
import type { MapId } from '@/world/cast';

export interface Save {
  skills: number[];
  bugs: number[];
  /** Points per question; 0 while it was only answered wrongly. */
  quiz: Record<string, number>;
  /** Best time on the course, in seconds. */
  run: number | null;
}

export const EMPTY: Save = { skills: [], bugs: [], quiz: {}, run: null };
export const POINTS = { skill: 20, bug: 45, quiz: 75, second: 35, gold: 300, silver: 200, bronze: 100 };
export const STOPS = Object.keys(QUIZ);
export const MOST = SKILLS.length * POINTS.skill + BUGS * POINTS.bug + STOPS.length * POINTS.quiz + POINTS.gold;

export const medal = (map: MapId, time: number | null) => {
  if (time === null) return null;
  const [gold, silver] = medals(map);
  return time <= gold ? 'gold' : time <= silver ? 'silver' : 'bronze';
};
export function score(map: MapId, s: Save) {
  const m = medal(map, s.run);
  return s.skills.length * POINTS.skill + s.bugs.length * POINTS.bug + Object.values(s.quiz).reduce((a, b) => a + b, 0) + (m ? POINTS[m] : 0);
}
/** 0 to 5, for the ranks in UI. */
export const rank = (points: number) => [0.12, 0.3, 0.55, 0.8, 1].filter((k) => points >= MOST * k).length;
/** Every challenge has been played to its end. */
export const complete = (s: Save) => s.skills.length === SKILLS.length && s.bugs.length === BUGS && Object.values(s.quiz).filter(Boolean).length === STOPS.length && s.run !== null;

const KEY = 'habibTown';
export function load(): Partial<Record<MapId, Save>> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; }
}
export function keep(all: Partial<Record<MapId, Save>>) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage blocked */ }
}
export const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
