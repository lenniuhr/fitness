// Settings: bodyweight log, default rest time, workouts per week, colour, JSON export and import.

import { useRef, useState } from 'preact/hooks';
import { clock } from '../../core/clock';
import { fmtAgo, fmtDate, fmtKg, fmtTime } from '../../core/format';
import { newId } from '../../core/ids';
import { PALETTE_IDS } from '../../core/types';
import type { Snapshot } from '../../db/db';
import { buildExport, exportFileName, parseImport } from '../../db/exportImport';
import {
  bodyweight,
  debugEnabled,
  deleteBodyweight,
  nowMin,
  profileId,
  replaceProfileData,
  reportError,
  saveBodyweight,
  setDebugEnabled,
  settings,
  snapshot,
  updateSettings,
} from '../../state/store';
import { RestStepper, Screen, Stepper } from '../components';
import { PALETTES } from '../palettes';
import { SwipeRow } from '../SwipeRow';

/** When this version of the app was built, filled in by vite.config.ts. */
declare const __BUILT_AT__: string;

/**
 * Saves the export. On iPhone the share sheet is the reliable way out of an
 * installed web app ("Save to Files"); elsewhere a normal download.
 */
async function saveExport(): Promise<boolean> {
  const nowIso = clock.nowIso();
  const json = JSON.stringify(buildExport(snapshot(), nowIso), null, 2);
  const name = exportFileName(nowIso);
  const file = new File([json], name, { type: 'application/json' });
  const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (isIos && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return true;
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}

export function SettingsScreen() {
  const now = new Date(nowMin.value);
  const log = [...bodyweight.value].sort((a, b) => (a.date < b.date ? 1 : -1));
  const latest = log[0]?.kg ?? 80;
  const [bwDraft, setBwDraft] = useState(latest);
  const [pendingImport, setPendingImport] = useState<{ name: string; data: Snapshot } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const taps = useRef<number[]>([]);

  const onFile = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    setImportError(null);
    try {
      setPendingImport({ name: f.name, data: parseImport(await f.text()) });
    } catch (err) {
      setImportError(err instanceof Error ? err.message : String(err));
    }
  };

  // Five quick taps on the version line toggle the debug panel, for the
  // installed app where adding ?debug=1 to the address is not possible.
  const onVersionTap = () => {
    const t = Date.now();
    taps.current = [...taps.current.filter((x) => t - x < 2000), t];
    if (taps.current.length >= 5) {
      taps.current = [];
      setDebugEnabled(!debugEnabled.value);
    }
  };

  const s = settings.value;
  return (
    <Screen back title="Settings">

      <div class="section-label">Bodyweight</div>
      <div class="pad">
        <div class="row-between">
          <div style={{ flex: 1 }}>
            <Stepper value={bwDraft} step={0.5} min={30} max={250} unit="kg" onChange={setBwDraft} />
          </div>
          <button
            class="btn primary small"
            onClick={() => saveBodyweight({ id: newId(), date: clock.nowIso(), kg: bwDraft })}
          >
            Log
          </button>
        </div>
        <div class="small muted" style={{ marginTop: 6 }}>
          Used for the strength standards and for pull-ups.
        </div>
      </div>
      <div class="list" style={{ marginTop: 12 }}>
        {log.slice(0, 12).map((b) => (
          <SwipeRow key={b.id} label={`Remove ${fmtKg(b.kg)} kg`} onRemove={() => deleteBodyweight(b.id)}>
            <div class="list-row" style={{ minHeight: 48 }}>
              <span class="grow num">{fmtDate(b.date, true)}</span>
              <span class="num" style={{ fontWeight: 600 }}>
                {fmtKg(b.kg)} kg
              </span>
            </div>
          </SwipeRow>
        ))}
        {log.length === 0 && <div class="empty small">No entries yet.</div>}
      </div>

      <div class="section-label">Training</div>
      <div class="field">
        <label>Default rest time (a routine can set its own per exercise)</label>
        <RestStepper value={s.defaultRestSec} min={15} onChange={(v) => updateSettings({ defaultRestSec: v })} />
      </div>
      <div class="field">
        <label>Workouts per week to keep the flame</label>
        <Stepper value={s.workoutsPerWeek} step={1} min={1} max={7} decimals={false} onChange={(v) => updateSettings({ workoutsPerWeek: v })} />
        <div class="small muted">Each week with this many workouts adds 0.1 to your level, up to 0.5. A week with fewer takes 0.1 away.</div>
      </div>

      <div class="section-label">Look</div>
      <div class="field">
        <div class="label">Colour: {PALETTES[s.palette].name}</div>
        <div class="swatches">
          {PALETTE_IDS.map((id) => (
            <button key={id} class={id === s.palette ? 'on' : ''} onClick={() => updateSettings({ palette: id })} aria-label={PALETTES[id].name} aria-pressed={id === s.palette}>
              <span style={{ background: PALETTES[id].accent }} />
            </button>
          ))}
        </div>
      </div>

      <div class="section-label">Data</div>
      <div class="pad stack">
        <div class="small muted">
          Everything lives in this browser only. Export regularly: it protects against a lost phone or a deleted icon and carries the data to the next phone.
          {s.lastExportAt ? ` Last export ${fmtAgo(s.lastExportAt, now)}.` : ' No export yet.'}
        </div>
        <button
          class="btn primary block"
          onClick={() =>
            saveExport()
              .then((ok) => ok && updateSettings({ lastExportAt: clock.nowIso() }))
              .catch(reportError)
          }
        >
          Export JSON
        </button>
        <button class="btn block" onClick={() => fileRef.current?.click()}>
          Import JSON
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={onFile} />
        {importError && <div class="hint" style={{ margin: 0, color: 'var(--danger)', background: 'rgba(255,90,95,0.1)' }}>{importError}</div>}
        {pendingImport && (
          <div class="hint quiet" style={{ margin: 0 }}>
            <div style={{ color: 'var(--text)', fontWeight: 600, marginBottom: 6 }}>Replace all data in this profile?</div>
            <div class="small">
              {pendingImport.name}: {pendingImport.data.workouts.length} workouts, {pendingImport.data.templates.length} routines, {pendingImport.data.exercises.length} exercises,{' '}
              {pendingImport.data.bodyweight.length} bodyweight entries.
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button
                class="btn primary small"
                onClick={() => {
                  replaceProfileData(pendingImport.data)
                    .then(() => setPendingImport(null))
                    .catch(reportError);
                }}
              >
                Replace
              </button>
              <button class="btn small" onClick={() => setPendingImport(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* The muscle pictures and the stretching figure are adapted from Z-Anatomy, which asks for this credit. */}
      <div class="pad small muted" style={{ marginTop: 32, textAlign: 'center' }}>
        Muscle and stretching pictures adapted from{' '}
        <a href="https://www.z-anatomy.com" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>
          Z-Anatomy
        </a>
        ,{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>
          CC BY-SA 4.0
        </a>
        , based on BodyParts3D by The Database Center for Life Science,{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>
          CC BY 4.0
        </a>
      </div>

      {/* The rank emblem ornaments are CC BY 3.0, which asks for this credit. */}
      <div class="pad small muted" style={{ marginTop: 8, textAlign: 'center' }}>
        Wreath, star, diamond and crown by Lorc,{' '}
        <a href="https://game-icons.net" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>
          game-icons.net
        </a>
        ,{' '}
        <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>
          CC BY 3.0
        </a>
      </div>

      <div class="pad small muted" style={{ marginTop: 8, textAlign: 'center' }} onClick={onVersionTap}>
        Version {fmtDate(__BUILT_AT__, true)}, {fmtTime(__BUILT_AT__)} · profile {profileId.value}
        {debugEnabled.value ? ' · debug on' : ''}
      </div>
    </Screen>
  );
}
