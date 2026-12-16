// Display helpers. Numbers are the main visual element, so they are kept short:
// no trailing zeros, one decimal for levels.

import { BUFF_STEPS_PER_LEVEL } from './buff';

export function fmtKg(kg: number): string {
  return String(Math.round(kg * 100) / 100);
}

/**
 * Levels are cut, not rounded, to one decimal so the number never claims a level
 * the lifter has not reached: 5.96 shows as "5.9", not "6.0".
 */
export function fmtLevel(level: number): string {
  return (Math.floor(level * 10 + 1e-9) / 10).toFixed(1);
}

/** What the training buff adds to the level: "+0.3". */
export function fmtBuff(steps: number): string {
  return `+${steps / BUFF_STEPS_PER_LEVEL}`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDate(iso: string, withYear = false): string {
  const d = new Date(iso);
  const base = `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return withYear ? `${base} ${d.getFullYear()}` : base;
}

export function fmtShortDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function fmtTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** How long a workout took: "60 min". */
export function fmtMinutes(w: { startedAt: string; finishedAt?: string }): string {
  return `${Math.round((Date.parse(w.finishedAt ?? w.startedAt) - Date.parse(w.startedAt)) / 60_000)} min`;
}

/** "2:05" for a rest timer, "1:02:05" past an hour. */
export function fmtClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/**
 * A typed rest time in seconds: "2:30", or one number. WHY a small number means
 * minutes: "3" is three minutes to everybody, and nobody rests for 3 seconds.
 */
export function parseRest(text: string): number | undefined {
  const [, min, sec] = /^\s*(\d+):(\d{1,2})\s*$/.exec(text) ?? [];
  if (min !== undefined) return Number(min) * 60 + Number(sec);
  const n = parseFloat(text.replace(',', '.'));
  if (Number.isNaN(n)) return undefined;
  return Math.round(n < 15 ? n * 60 : n);
}

/** "3 days ago", "today", for the routines. */
export function fmtAgo(iso: string, now: Date): string {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(new Date(iso))) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  return `${Math.round(days / 7)} weeks ago`;
}

/** "80 kg", or for bodyweight lifts "BW", "BW + 5 kg", "BW − 20 kg" (assisted). */
export function fmtLoad(weight: number, bodyweightLift: boolean): string {
  if (!bodyweightLift) return `${fmtKg(weight)} kg`;
  if (weight === 0) return 'BW';
  return weight > 0 ? `BW + ${fmtKg(weight)} kg` : `BW − ${fmtKg(-weight)} kg`;
}

/** "80 × 11" with no-break spaces, so a line of sets wraps between sets, never inside one. */
export function fmtSet(weight: number, reps: number): string {
  return `${fmtKg(weight)}\u00a0×\u00a0${reps}`;
}
