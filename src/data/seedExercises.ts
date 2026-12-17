// The starting exercise library. Ids are fixed strings so a later Hevy import
// mapping can point at them; names stay editable. The eight anchors are locked.
// The list is a sensible default for the four-day split until the Hevy export
// replaces it with the exercises actually used in five or more sessions.

import type { AnchorId, Exercise, LoadType, MuscleId } from '../core/types';

type Seed = [id: string, name: string, primary: MuscleId, secondary: MuscleId[], loadType: LoadType, anchor?: AnchorId];

const SEEDS: Seed[] = [
  // The eight anchors (spec "Levels and anchors").
  ['ex-bench-press', 'Barbell Bench Press', 'chest', ['triceps', 'shoulders'], 'barbell', 'chest'],
  ['ex-pull-up', 'Pull-up', 'lats', ['biceps', 'upperBack'], 'bodyweight', 'lats'],
  ['ex-tbar-row', 'Chest-Supported T-Bar Row', 'upperBack', ['lats', 'biceps'], 'machine', 'upperBack'],
  ['ex-db-shoulder-press', 'Seated Dumbbell Shoulder Press', 'shoulders', ['triceps', 'sideDelts'], 'dumbbell', 'shoulders'],
  ['ex-back-squat', 'Back Squat', 'quads', ['glutes', 'adductors', 'lowerBack'], 'barbell', 'quads'],
  ['ex-rdl', 'Romanian Deadlift', 'hamstrings', ['glutes', 'lowerBack'], 'barbell', 'hamstrings'],
  ['ex-ez-curl', 'EZ Bar Curl', 'biceps', ['forearms'], 'barbell', 'biceps'],
  ['ex-lying-extension-ez', 'Lying Triceps Extension (EZ Bar)', 'triceps', [], 'barbell', 'triceps'],
  // Chest
  ['ex-incline-db-press', 'Incline Dumbbell Press', 'chest', ['shoulders', 'triceps'], 'dumbbell'],
  ['ex-chest-press-machine', 'Chest Press (Machine)', 'chest', ['triceps', 'shoulders'], 'machine'],
  ['ex-incline-press-machine', 'Incline Chest Press (Machine)', 'chest', ['shoulders', 'triceps'], 'machine'],
  ['ex-chest-fly-machine', 'Chest Fly (Machine)', 'chest', ['shoulders'], 'machine'],
  ['ex-cable-crossover', 'Cable Crossover', 'chest', ['shoulders'], 'cable'],
  ['ex-dips', 'Dips', 'triceps', ['chest', 'shoulders'], 'bodyweight'],
  // Back
  // The long bar with any overhand grip, the V-handle, and the handles at shoulder
  // width. WHY no wide grip of its own: people lift almost the same with it.
  ['ex-pulldown-wide', 'Lat Pulldown', 'lats', ['biceps', 'upperBack'], 'cable'],
  ['ex-pulldown-close', 'Lat Pulldown (Close Grip)', 'lats', ['biceps', 'upperBack'], 'cable'],
  ['ex-pulldown-neutral', 'Lat Pulldown (Neutral Grip)', 'lats', ['biceps', 'upperBack'], 'cable'],
  ['ex-cable-row', 'Seated Cable Row', 'upperBack', ['lats', 'biceps'], 'cable'],
  ['ex-row-machine', 'Seated Row (Machine)', 'upperBack', ['lats', 'biceps'], 'machine'],
  ['ex-db-row', 'Single-Arm Dumbbell Row', 'lats', ['upperBack', 'biceps'], 'dumbbell'],
  ['ex-back-extension', 'Lower Back Extension', 'lowerBack', ['glutes', 'hamstrings'], 'bodyweight'],
  ['ex-back-extension-machine', 'Lower Back Extension (Machine)', 'lowerBack', [], 'machine'],
  // Shoulders
  ['ex-face-pull', 'Face Pull', 'rearDelts', ['upperBack', 'sideDelts'], 'cable'],
  ['ex-rear-delt-fly-machine', 'Rear Delt Fly (Machine)', 'rearDelts', ['upperBack'], 'machine'],
  ['ex-rear-delt-fly-cable', 'Single-Arm Rear Delt Fly (Cable)', 'rearDelts', ['upperBack'], 'cable'],
  ['ex-lateral-raise-machine', 'Lateral Raise (Machine)', 'sideDelts', [], 'machine'],
  ['ex-lateral-raise-db', 'Lateral Raise (Dumbbell)', 'sideDelts', [], 'dumbbell'],
  ['ex-lateral-raise-cable', 'Lateral Raise (Cable)', 'sideDelts', [], 'cable'],
  // Arms
  ['ex-hammer-curl', 'Hammer Curl', 'biceps', ['forearms'], 'dumbbell'],
  ['ex-incline-curl', 'Incline Dumbbell Curl', 'biceps', [], 'dumbbell'],
  ['ex-incline-hammer-curl', 'Incline Hammer Curl', 'biceps', ['forearms'], 'dumbbell'],
  ['ex-preacher-ez', 'Preacher Curl (EZ Bar)', 'biceps', ['forearms'], 'barbell'],
  ['ex-preacher-machine', 'Preacher Curl (Machine)', 'biceps', [], 'machine'],
  ['ex-bar-pushdown', 'Bar Pushdown', 'triceps', [], 'cable'],
  ['ex-rope-pushdown', 'Rope Pushdown', 'triceps', [], 'cable'],
  ['ex-overhead-ext-cable', 'Overhead Triceps Extension (Cable)', 'triceps', [], 'cable'],
  ['ex-overhead-ext-db', 'Overhead Triceps Extension (Dumbbell)', 'triceps', [], 'dumbbell'],
  // Legs
  ['ex-leg-press', 'Leg Press', 'quads', ['glutes', 'adductors'], 'machine'],
  ['ex-leg-extension', 'Leg Extension', 'quads', [], 'machine'],
  ['ex-lying-leg-curl', 'Lying Leg Curl', 'hamstrings', [], 'machine'],
  ['ex-seated-leg-curl', 'Seated Leg Curl', 'hamstrings', [], 'machine'],
  ['ex-hip-thrust', 'Hip Thrust', 'glutes', ['hamstrings'], 'barbell'],
  ['ex-hip-adduction', 'Hip Adduction (Machine)', 'adductors', [], 'machine'],
  ['ex-hip-abduction', 'Hip Abduction (Machine)', 'glutes', [], 'machine'],
  ['ex-calf-press', 'Calf Press (Machine)', 'calves', [], 'machine'],
  // Core
  ['ex-cable-crunch', 'Cable Crunch', 'abs', [], 'cable'],
  ['ex-hanging-leg-raise', 'Hanging Leg Raise', 'abs', [], 'bodyweight'],
];

export function seedExercises(createdAt: string): Exercise[] {
  return SEEDS.map(([id, name, primary, secondary, loadType, anchor]) => ({
    id,
    name,
    primary,
    secondary,
    loadType,
    ...(anchor ? { anchor } : {}),
    createdAt,
  }));
}
