// JSON export and import (spec "Export format rules").
// The export is the safety net against a lost phone or a deleted home-screen
// icon, and the way the data moves to the next phone or a native app. So it
// carries a format version, references exercises by stable id, stores
// timestamps as ISO strings and weights as plain kg numbers, and keeps each
// logged exercise's raw fatigue score and bucket. Everything runs offline.

import { DEFAULT_SETTINGS, DEFAULT_STRETCHING, LOAD_TYPES, MUSCLES, PALETTE_IDS, type Settings } from '../core/types';
import { RECORD_STORES, type RecordStore, type Snapshot } from './db';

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

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isText = (v: unknown): v is string => typeof v === 'string';
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isDate = (v: unknown) => isText(v) && !Number.isNaN(Date.parse(v));
const isListOf = (v: unknown, check: (item: unknown) => boolean) => Array.isArray(v) && v.every(check);
const isOneOf = (v: unknown, list: readonly string[]) => isText(v) && list.includes(v);

const isOptionalText = (v: unknown) => v === undefined || isText(v);
const isMachine = (m: unknown) => isObject(m) && isText(m.id) && isText(m.name);

const isSet = (s: unknown) => isObject(s) && isText(s.id) && isNumber(s.weight) && isNumber(s.reps) && (s.warmup === undefined || typeof s.warmup === 'boolean') && isDate(s.loggedAt);
const isEntry = (e: unknown) => isObject(e) && isText(e.id) && isListOf(e.pool, isText) && isOptionalText(e.exerciseId) && isOptionalText(e.machineId) && isListOf(e.sets, isSet);

const isSlot = (s: unknown) => isObject(s) && isText(s.id) && isListOf(s.exerciseIds, isText) && (s.machines === undefined || (isObject(s.machines) && !Array.isArray(s.machines) && Object.values(s.machines).every(isText)));

/** What the screens need from each record; anything less would break them after the import. */
const CHECKS: Record<RecordStore, (r: Record<string, unknown>) => boolean> = {
  exercises: (r) => isText(r.name) && isOneOf(r.primary, MUSCLES) && isListOf(r.secondary, (m) => isOneOf(m, MUSCLES)) && isOneOf(r.loadType, LOAD_TYPES) && (r.machines === undefined || isListOf(r.machines, isMachine)),
  templates: (r) => isText(r.name) && isNumber(r.order) && isListOf(r.slots, isSlot),
  workouts: (r) => isText(r.name) && isDate(r.startedAt) && (r.finishedAt === undefined || isDate(r.finishedAt)) && isListOf(r.entries, isEntry),
  bodyweight: (r) => isDate(r.date) && isNumber(r.kg),
};

const isStretching = (s: unknown) => isObject(s) && isNumber(s.pauseSec) && isListOf(s.items, (i) => isObject(i) && isText(i.id) && isNumber(i.sec)) && isListOf(s.days, isText);

/** Damaged or missing settings fall back to their default; they are no reason to refuse a backup. */
function readSettings(raw: Partial<Settings> | undefined): Settings {
  const s = { ...DEFAULT_SETTINGS, ...raw };
  if (!isNumber(s.defaultRestSec)) s.defaultRestSec = DEFAULT_SETTINGS.defaultRestSec;
  if (!Number.isInteger(s.workoutsPerWeek) || s.workoutsPerWeek < 1 || s.workoutsPerWeek > 7) s.workoutsPerWeek = DEFAULT_SETTINGS.workoutsPerWeek;
  if (!isNumber(s.libraryVersion)) delete s.libraryVersion;
  if (!isOneOf(s.palette, PALETTE_IDS)) s.palette = DEFAULT_SETTINGS.palette;
  if (!isStretching(s.stretching)) s.stretching = DEFAULT_STRETCHING;
  return s;
}

/**
 * Checks an import before it replaces anything. It refuses files from another
 * app or a newer format, any damaged record, and any workout that points at an
 * exercise the file does not contain, because a half-valid import would break
 * the app after the old data is gone.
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
  for (const key of RECORD_STORES) {
    const list: unknown = d[key];
    if (!Array.isArray(list)) throw new Error(`The file has no ${key} list.`);
    if (!list.every((r) => isObject(r) && isText(r.id) && CHECKS[key](r))) throw new Error(`The file is damaged: a record in ${key} is not complete.`);
  }
  const exerciseIds = new Set(d.exercises!.map((e) => e.id));
  for (const w of d.workouts!)
    for (const e of w.entries)
      if (e.exerciseId && !exerciseIds.has(e.exerciseId))
        throw new Error(`Workout "${w.name}" uses an exercise that is not in the file.`);
  return {
    exercises: d.exercises!,
    templates: d.templates!,
    workouts: d.workouts!,
    bodyweight: d.bodyweight!,
    settings: readSettings(d.settings),
  };
}
