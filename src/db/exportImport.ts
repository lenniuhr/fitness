// JSON export and import (spec "Export format rules").
// The export is the safety net against a lost phone or a deleted home-screen
// icon, and the way the data moves to the next phone or a native app. So it
// carries a format version, references exercises by stable id, stores
// timestamps as ISO strings and weights as plain kg numbers, and keeps each
// logged exercise's raw fatigue score and bucket. Everything runs offline.

import type { Snapshot } from './db';
import { DEFAULT_SETTINGS } from '../core/types';

export const EXPORT_FORMAT = 'fitness-export';
export const EXPORT_VERSION = 1;

export interface ExportFile extends Snapshot {
  format: typeof EXPORT_FORMAT;
  version: number;
  exportedAt: string;
}

export function buildExport(snapshot: Snapshot, nowIso: string): ExportFile {
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: nowIso,
    exercises: snapshot.exercises,
    templates: snapshot.templates,
    workouts: snapshot.workouts,
    bodyweight: snapshot.bodyweight,
    settings: snapshot.settings,
  };
}

export function exportFileName(nowIso: string): string {
  return `fitness-export-${nowIso.slice(0, 10)}.json`;
}

/**
 * Checks an import before it replaces anything. It refuses files from another
 * app or a newer format, and any record without an id or with a workout that
 * points at an exercise the file does not contain, because a half-valid import
 * would silently break history.
 */
export function parseImport(text: string): Snapshot {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON.');
  }
  const d = data as Partial<ExportFile>;
  if (!d || d.format !== EXPORT_FORMAT) throw new Error('This is not a Fitness export file.');
  if (typeof d.version !== 'number' || d.version > EXPORT_VERSION)
    throw new Error(`Export format ${String(d.version)} is newer than this app understands (${EXPORT_VERSION}).`);
  for (const key of ['exercises', 'templates', 'workouts', 'bodyweight'] as const) {
    if (!Array.isArray(d[key])) throw new Error(`The file has no ${key} list.`);
    if ((d[key] as { id?: unknown }[]).some((r) => typeof r?.id !== 'string')) throw new Error(`A record in ${key} has no id.`);
  }
  const exerciseIds = new Set(d.exercises!.map((e) => e.id));
  for (const w of d.workouts!)
    for (const e of w.entries ?? [])
      if (e.exerciseId && !exerciseIds.has(e.exerciseId))
        throw new Error(`Workout "${w.name}" uses an exercise that is not in the file.`);
  return {
    exercises: d.exercises!,
    templates: d.templates!,
    workouts: d.workouts!,
    bodyweight: d.bodyweight!,
    settings: { ...DEFAULT_SETTINGS, ...(d.settings ?? {}) },
  };
}
