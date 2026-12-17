// Mock profiles for the debug panel. Each lives in its own database, so none
// of this can touch the real profile ("main").

import { DAY, HOUR, WEEK, clock } from '../core/clock';
import { recomputeFatigue } from '../core/fatigue';
import { dayKey } from '../core/stretching';
import type { Exercise, Template, Workout } from '../core/types';
import { DEFAULT_SETTINGS } from '../core/types';
import { seedExercises } from '../data/seedExercises';
import type { Snapshot } from '../db/db';
import { generateWorkouts } from './generate';

export const MOCK_PROFILES = [
  { id: 'empty', label: 'Empty', about: 'Library only, nothing logged' },
  { id: 'beginner', label: 'Fresh beginner', about: 'Four plans, three weeks of light training, 80 kg' },
  { id: 'hevy', label: 'Hevy-like history', about: 'Aug to Dec 2026, about 48 workouts, 88 kg; RDL last on 16 Oct, no squats' },
  { id: 'stale', label: 'Stale anchors', about: 'The Hevy-like history, ten weeks in the past' },
  { id: 'midworkout', label: 'Mid-workout', about: 'Hevy-like history plus a running workout' },
] as const;

export type MockProfileId = (typeof MOCK_PROFILES)[number]['id'];

function slot(id: string, exerciseIds: string[], restSec?: number) {
  return { id, exerciseIds, ...(restSec ? { restSec } : {}) };
}

/** The current four-day split as plans, used by every mock profile. */
export function splitTemplates(createdAt: string): Template[] {
  return [
    {
      id: 'tpl-chest-biceps',
      name: 'Chest & Biceps',
      order: 0,
      createdAt,
      slots: [
        slot('cb1', ['ex-bench-press'], 180),
        slot('cb2', ['ex-incline-db-press', 'ex-chest-press-machine']),
        slot('cb3', ['ex-chest-fly-machine', 'ex-cable-crossover']),
        slot('cb4', ['ex-ez-curl']),
        slot('cb5', ['ex-incline-curl', 'ex-hammer-curl']),
        slot('cb6', ['ex-lateral-raise-machine', 'ex-lateral-raise-db'], 90),
      ],
    },
    {
      id: 'tpl-back-triceps',
      name: 'Back & Triceps',
      order: 1,
      createdAt,
      slots: [
        slot('bt1', ['ex-pull-up'], 180),
        slot('bt2', ['ex-tbar-row']),
        slot('bt3', ['ex-pulldown-wide', 'ex-pulldown-neutral']),
        slot('bt4', ['ex-lying-extension-ez', 'ex-bar-pushdown']),
        slot('bt5', ['ex-overhead-ext-cable', 'ex-rope-pushdown']),
        slot('bt6', ['ex-face-pull'], 90),
      ],
    },
    {
      id: 'tpl-legs-arms',
      name: 'Legs & Arms',
      order: 2,
      createdAt,
      slots: [
        slot('la1', ['ex-back-squat', 'ex-leg-press'], 180),
        slot('la2', ['ex-rdl'], 150),
        slot('la3', ['ex-leg-extension']),
        slot('la4', ['ex-lying-leg-curl', 'ex-seated-leg-curl']),
        slot('la5', ['ex-calf-press'], 90),
        slot('la6', ['ex-hammer-curl', 'ex-preacher-machine']),
      ],
    },
    {
      id: 'tpl-chest-back',
      name: 'Chest & Back',
      order: 3,
      createdAt,
      slots: [
        slot('cbk1', ['ex-incline-db-press']),
        slot('cbk2', ['ex-tbar-row', 'ex-cable-row']),
        slot('cbk3', ['ex-db-shoulder-press']),
        slot('cbk4', ['ex-pulldown-neutral', 'ex-pulldown-wide']),
        slot('cbk5', ['ex-chest-fly-machine', 'ex-cable-crossover']),
        slot('cbk6', ['ex-lateral-raise-machine', 'ex-lateral-raise-db'], 90),
      ],
    },
  ];
}

/** Start weights chosen so the history ends near the spec's Dec 2026 estimates. */
const HEVY_START: Record<string, number> = {
  'ex-bench-press': 72.5,
  'ex-pull-up': 0,
  'ex-tbar-row': 52.5,
  'ex-db-shoulder-press': 20,
  'ex-rdl': 90,
  'ex-ez-curl': 30,
  'ex-lying-extension-ez': 28,
  'ex-bar-pushdown': 25,
  'ex-incline-db-press': 24,
  'ex-chest-press-machine': 60,
  'ex-chest-fly-machine': 50,
  'ex-cable-crossover': 15,
  'ex-pulldown-wide': 60,
  'ex-pulldown-neutral': 65,
  'ex-cable-row': 60,
  'ex-lateral-raise-machine': 25,
  'ex-lateral-raise-db': 10,
  'ex-leg-press': 140,
  'ex-leg-extension': 55,
  'ex-lying-leg-curl': 40,
  'ex-seated-leg-curl': 50,
  'ex-calf-press': 90,
  'ex-hammer-curl': 16,
  'ex-incline-curl': 12,
  'ex-preacher-machine': 30,
  'ex-rope-pushdown': 22.5,
  'ex-overhead-ext-cable': 20,
  'ex-face-pull': 20,
};

function hevyLike(exercises: Exercise[], templates: Template[], shiftMs = 0): Workout[] {
  const rdlEnd = Date.parse('2026-10-16T23:59:00') - shiftMs;
  return generateWorkouts({
    fromMs: Date.parse('2026-08-25T00:00:00') - shiftMs,
    toMs: Date.parse('2026-12-12T00:00:00') - shiftMs,
    perWeek: 3.1,
    templates,
    exercises,
    progression: 0.55,
    seed: 2026,
    start: HEVY_START,
    // No squats at all, and the Romanian deadlift dropped after 16 Oct (spec estimate table).
    avoid: (id, at) => id === 'ex-back-squat' || (id === 'ex-rdl' && at > rdlEnd),
  });
}

/** Builds a mock profile's data relative to the app clock's current time. */
export function buildMockProfile(id: MockProfileId): Snapshot {
  const nowIso = clock.nowIso();
  const nowMs = clock.nowMs();
  const exercises = seedExercises(nowIso);
  const settings = { ...DEFAULT_SETTINGS };
  if (id === 'empty') return { exercises, templates: [], workouts: [], bodyweight: [], settings };

  const templates = splitTemplates(nowIso);
  if (id === 'beginner') {
    const workouts = generateWorkouts({
      fromMs: nowMs - 3 * WEEK,
      toMs: nowMs - 2 * HOUR,
      perWeek: 3,
      templates,
      exercises,
      progression: 0.8,
      seed: 7,
      start: { 'ex-bench-press': 40, 'ex-back-squat': 50, 'ex-rdl': 50, 'ex-pull-up': -30, 'ex-tbar-row': 30, 'ex-db-shoulder-press': 10, 'ex-ez-curl': 18, 'ex-lying-extension-ez': 15, 'ex-bar-pushdown': 15 },
    });
    return { exercises, templates, workouts, bodyweight: [{ id: 'bw-1', date: new Date(nowMs - 3 * WEEK).toISOString(), kg: 80 }], settings };
  }

  const bodyweight = [
    { id: 'bw-1', date: '2026-08-26T07:30:00.000Z', kg: 86.5 },
    { id: 'bw-2', date: '2026-10-01T07:30:00.000Z', kg: 87.4 },
    { id: 'bw-3', date: '2026-11-27T07:30:00.000Z', kg: 88 },
  ];
  if (id === 'stale') {
    const shift = 10 * WEEK;
    return {
      exercises,
      templates,
      workouts: hevyLike(exercises, templates, shift),
      bodyweight: bodyweight.map((b) => ({ ...b, date: new Date(Date.parse(b.date) - shift).toISOString() })),
      settings,
    };
  }

  // Stretched on the last 12 days but one.
  settings.stretching = { ...settings.stretching, days: [1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => dayKey(new Date(nowMs - n * DAY))) };
  const workouts = hevyLike(exercises, templates);
  if (id === 'midworkout') {
    // A Chest & Biceps session started 25 minutes ago: bench done, incline started.
    const start = nowMs - 25 * 60_000;
    const at = (min: number) => new Date(start + min * 60_000).toISOString();
    const t = templates[0];
    const byId = new Map(exercises.map((e) => [e.id, e]));
    const running: Workout = {
      id: 'mock-running',
      name: t.name,
      templateId: t.id,
      startedAt: new Date(start).toISOString(),
      entries: t.slots.map((s, i) => ({
        id: `mock-e${i}`,
        slotId: s.id,
        pool: [...s.exerciseIds],
        exerciseId: s.exerciseIds.length === 1 ? s.exerciseIds[0] : i === 1 ? s.exerciseIds[0] : undefined,
        restSec: s.restSec,
        sets:
          i === 0
            ? [
                { id: 'm1', weight: 40, reps: 10, warmup: true, loggedAt: at(3) },
                { id: 'm2', weight: 80, reps: 11, warmup: false, loggedAt: at(6) },
                { id: 'm3', weight: 80, reps: 9, warmup: false, loggedAt: at(10) },
                { id: 'm4', weight: 80, reps: 8, warmup: false, loggedAt: at(14) },
              ]
            : i === 1
              ? [{ id: 'm5', weight: 26, reps: 10, warmup: false, loggedAt: at(20) }]
              : [],
      })),
    };
    workouts.push(recomputeFatigue(running, byId));
  }
  return { exercises, templates, workouts, bodyweight, settings };
}

export function isMockProfile(id: string): id is MockProfileId {
  return MOCK_PROFILES.some((p) => p.id === id);
}

/** Midnight (local) of the day `daysAgo` days before now, for the fake-workout form. */
export function dayStart(daysAgo: number, nowMs: number): number {
  const d = new Date(nowMs - daysAgo * DAY);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
