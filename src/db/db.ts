// IndexedDB storage. Each profile is its own database ("fitness-main",
// "fitness-beginner", …) so mock data can never touch real training data
// (spec "Separate databases per profile"). The data is small (hundreds of
// workouts), so the app loads a whole profile into memory and writes through.

import { deleteDB, openDB, type IDBPDatabase } from 'idb';
import type { BodyweightEntry, Exercise, Settings, Template, Workout } from '../core/types';
import { DEFAULT_SETTINGS } from '../core/types';

export const RECORD_STORES = ['exercises', 'templates', 'workouts', 'bodyweight'] as const;
export type RecordStore = (typeof RECORD_STORES)[number];

export interface Snapshot {
  exercises: Exercise[];
  templates: Template[];
  workouts: Workout[];
  bodyweight: BodyweightEntry[];
  settings: Settings;
}

const DB_VERSION = 1;

export function dbName(profileId: string): string {
  return `fitness-${profileId}`;
}

export class ProfileDb {
  private constructor(
    readonly profileId: string,
    private readonly db: IDBPDatabase,
  ) {}

  static async open(profileId: string): Promise<ProfileDb> {
    const db = await openDB(dbName(profileId), DB_VERSION, {
      upgrade(d) {
        for (const store of RECORD_STORES) if (!d.objectStoreNames.contains(store)) d.createObjectStore(store, { keyPath: 'id' });
        // Key-value store for settings and flags such as "library seeded".
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
      },
    });
    return new ProfileDb(profileId, db);
  }

  async loadAll(): Promise<Snapshot> {
    const [exercises, templates, workouts, bodyweight, settings] = await Promise.all([
      this.db.getAll('exercises'),
      this.db.getAll('templates'),
      this.db.getAll('workouts'),
      this.db.getAll('bodyweight'),
      this.db.get('meta', 'settings'),
    ]);
    return { exercises, templates, workouts, bodyweight, settings: { ...DEFAULT_SETTINGS, ...(settings ?? {}) } };
  }

  async getMeta<T>(key: string): Promise<T | undefined> {
    return this.db.get('meta', key);
  }

  async setMeta(key: string, value: unknown): Promise<void> {
    await this.db.put('meta', value, key);
  }

  async put<T extends { id: string }>(store: RecordStore, value: T): Promise<void> {
    await this.db.put(store, value);
  }

  async putMany<T extends { id: string }>(store: RecordStore, values: T[]): Promise<void> {
    const tx = this.db.transaction(store, 'readwrite');
    await Promise.all([...values.map((v) => tx.store.put(v)), tx.done]);
  }

  async delete(store: RecordStore, id: string): Promise<void> {
    await this.db.delete(store, id);
  }

  /** Replaces the whole profile in one transaction, used by JSON import and mock profiles. */
  async replaceAll(snapshot: Snapshot): Promise<void> {
    const tx = this.db.transaction([...RECORD_STORES, 'meta'], 'readwrite');
    const ops: Promise<unknown>[] = [];
    for (const store of RECORD_STORES) {
      const s = tx.objectStore(store);
      ops.push(s.clear());
      for (const v of snapshot[store] as { id: string }[]) ops.push(s.put(v));
    }
    ops.push(tx.objectStore('meta').put(snapshot.settings, 'settings'));
    ops.push(tx.objectStore('meta').put(true, 'seeded'));
    await Promise.all([...ops, tx.done]);
  }

  close() {
    this.db.close();
  }
}

export async function deleteProfileDb(profileId: string): Promise<void> {
  await deleteDB(dbName(profileId));
}
