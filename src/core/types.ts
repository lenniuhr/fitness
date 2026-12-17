// Domain types shared by the logic, the storage layer and the export format.
// Every record carries a stable string id: names change, ids never do, so the
// history and the JSON export survive renames (spec: "never derived from the name").

/** Muscles used by the fatigue model and the body icons. */
export const MUSCLES = [
  'chest',
  'shoulders', // front delts; the "Shoulders" level group
  'sideDelts',
  'rearDelts',
  'upperBack', // traps, rhomboids
  'lats',
  'lowerBack',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'quads',
  'adductors', // inner thigh; the abductors count as glutes
  'hamstrings',
  'glutes',
  'calves',
] as const;
export type MuscleId = (typeof MUSCLES)[number];

export const MUSCLE_LABELS: Record<MuscleId, string> = {
  chest: 'Chest',
  shoulders: 'Front delts',
  sideDelts: 'Side delts',
  rearDelts: 'Rear delts',
  upperBack: 'Upper back',
  lats: 'Lats',
  lowerBack: 'Lower back',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  quads: 'Quads',
  adductors: 'Adductors',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
};

/**
 * How the logged weight is meant.
 * barbell: total including the bar. dumbbell: per dumbbell.
 * machine / cable: the stack or plate number. bodyweight: added weight, negative = assisted.
 */
export const LOAD_TYPES = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight'] as const;
export type LoadType = (typeof LOAD_TYPES)[number];

export const LOAD_TYPE_LABELS: Record<LoadType, string> = {
  barbell: 'Barbell, total weight',
  dumbbell: 'Dumbbell, per dumbbell',
  machine: 'Machine',
  cable: 'Cable',
  bodyweight: 'Bodyweight plus added weight',
};

/** The eight level groups, each with exactly one fixed anchor lift. */
export const ANCHORS = ['chest', 'lats', 'upperBack', 'shoulders', 'quads', 'hamstrings', 'biceps', 'triceps'] as const;
export type AnchorId = (typeof ANCHORS)[number];

export type Bucket = 'fresh' | 'pre' | 'fatigued';

/** Read out for the battery that shows the state on screen. */
export const BUCKET_LABELS: Record<Bucket, string> = {
  fresh: 'Battery full: muscles not used yet in this workout',
  pre: 'Battery half: these muscles already worked in this workout',
  fatigued: 'Battery low: these muscles already worked a lot in this workout',
};

/** One of several machines an exercise is done on, such as "Technogym" or the name of a gym. */
export interface Machine {
  id: string;
  name: string;
}

export interface Exercise {
  id: string;
  name: string;
  primary: MuscleId;
  /** Each secondary counts half in the fatigue score; flat on purpose. */
  secondary: MuscleId[];
  loadType: LoadType;
  /** Set only on the eight anchor lifts, which are locked in the editor. */
  anchor?: AnchorId;
  /** Only in data from older versions, often the machine's brand. No longer shown, but offered as the name of the first machine. */
  note?: string;
  /** Absent until the user adds one, see core/machines.ts. */
  machines?: Machine[];
  createdAt: string;
}

export interface Slot {
  id: string;
  /** Pool of allowed exercises; the same exercise may sit in several pools. */
  exerciseIds: string[];
  /** The machine to use, by exercise id. */
  machines?: Record<string, string>;
  /** Overrides the default rest time when set. */
  restSec?: number;
}

export interface Template {
  id: string;
  name: string;
  slots: Slot[];
  order: number;
  createdAt: string;
}

export interface SetLog {
  id: string;
  /** kg; per dumbbell for dumbbell lifts, added weight (negative = assisted) for bodyweight lifts. */
  weight: number;
  /** Full reps only. */
  reps: number;
  /** Only in data from older versions: warmups are no longer logged, and old ones are neither shown nor counted. */
  warmup?: boolean;
  loggedAt: string;
}

/**
 * One position in a workout. It starts as a planned slot (pool, no exercise
 * picked yet) and becomes a logged exercise once an exercise is chosen and sets
 * come in. Keeping both in one record means reordering slots during a workout
 * never separates a slot from its sets.
 */
export interface Entry {
  id: string;
  /** The template slot this entry came from; absent for exercises added on the fly. */
  slotId?: string;
  pool: string[];
  exerciseId?: string;
  machineId?: string;
  restSec?: number;
  /** Pre-fatigue score and bucket, see fatigue.ts. Taken again on loading. */
  fatigueScore?: number;
  fatigueBucket?: Bucket;
  /** In the order of the rows on screen, whatever order they were ticked in. */
  sets: SetLog[];
}

export interface Workout {
  id: string;
  name: string;
  templateId?: string;
  startedAt: string;
  /** Absent while the workout is running. */
  finishedAt?: string;
  entries: Entry[];
}

export interface BodyweightEntry {
  id: string;
  date: string;
  kg: number;
}

/** The colours to choose from; src/ui/palettes.ts says what each one looks like. */
export const PALETTE_IDS = ['blue', 'green', 'volt', 'orange', 'violet', 'white', 'magenta'] as const;
export type PaletteId = (typeof PALETTE_IDS)[number];

/** The daily stretch; the stretches themselves are fixed, see core/stretching.ts. */
export interface Stretching {
  /** Time to get into the next position. */
  pauseSec: number;
  items: { id: string; sec: number }[];
  /** Every day it was done, as local calendar days: "2026-12-17". */
  days: string[];
}

/** WHY 45 s: done daily it gives the calves about 10 minutes per week and the hamstrings more; studies see no further gain beyond that. */
export const DEFAULT_STRETCHING: Stretching = {
  pauseSec: 10,
  items: ['standing-fold', 'downward-dog', 'calf-wall', 'lying-hamstring', 'figure-four', 'seated-fold', 'childs-pose'].map((id) => ({ id, sec: 45 })),
  days: [],
};

export interface Settings {
  defaultRestSec: number;
  /** How many workouts a week needs to feed the training buff, 1 to 7. */
  workoutsPerWeek: number;
  palette: PaletteId;
  stretching: Stretching;
  /** Which one-time updates the exercise library already got, see data/alignAnchors.ts. Absent before the first one. */
  libraryVersion?: number;
  /** When the last JSON export was made, shown in Settings as a nudge to back up. */
  lastExportAt?: string;
}

export const DEFAULT_SETTINGS: Settings = {
  defaultRestSec: 120,
  workoutsPerWeek: 3,
  palette: 'blue',
  stretching: DEFAULT_STRETCHING,
};
