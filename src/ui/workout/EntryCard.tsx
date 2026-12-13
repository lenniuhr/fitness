// One exercise of the running workout, logged in place inside the workout list:
// a head with icon, name and rep range; the pool exercises as chips while the
// choice is still open; the two reference lines; set rows prefilled from last
// time so confirming a set is one tap. Weight and reps are typed, and tapping
// the set number turns the set into a warmup and back.
// WHY in place: the user wants the whole workout on one level, so choosing,
// ticking and adding sets never costs a navigation step mid-set.

import { useState } from 'preact/hooks';
import { clock } from '../../core/clock';
import { entryStart, preFatigue } from '../../core/fatigue';
import { fmtKg, fmtSet, fmtShortDate } from '../../core/format';
import { epley } from '../../core/levels';
import { basisOf, compareSet, findLastTimes, prefillRows, readyToGoUp, workingSets, type PrefillRow, type Reference } from '../../core/suggest';
import { BUCKET_LABELS, MUSCLE_LABELS, type Entry, type Exercise, type Workout } from '../../core/types';
import { exercisesById, inspectMode, workouts } from '../../state/store';
import { deleteSet, logSet, pickExercise, removeEntry, updateSet, type SetInput } from '../../state/workout';
import { BodyIcon } from '../BodyIcon';
import { NumberField } from '../components';
import { ExercisePicker } from '../ExercisePicker';
import { IconCheck, IconClose, IconPlus, IconTrash } from '../icons';

/** Assisted bodyweight lifts are logged as negative weight; everything else starts at 0. */
export const minWeightOf = (ex: Exercise | undefined) => (ex?.loadType === 'bodyweight' ? -150 : 0);

/** DOM id of an entry's card, so the list can scroll a card into view. */
export const entryDomId = (entryId: string) => `entry-${entryId}`;

export function EntryCard(props: { entry: Entry; workout: Workout }) {
  const { entry, workout } = props;
  const ex = entry.exerciseId ? exercisesById.value.get(entry.exerciseId) : undefined;
  const [pickingOther, setPickingOther] = useState(false);
  const locked = entry.sets.length > 0;
  const poolExercises = entry.pool.map((id) => exercisesById.value.get(id)).filter((e): e is Exercise => !!e);
  // Once a set is logged the exercise is fixed, so the chips would only be
  // disabled noise; they show while the choice is still open.
  const showChips = !locked && (poolExercises.length > 1 || !ex);

  return (
    <section class="entry-card" id={entryDomId(entry.id)}>
      <div class="entry-head">
        {ex ? (
          <BodyIcon primary={ex.primary} secondary={ex.secondary} loadType={ex.loadType} size={44} />
        ) : (
          <span class="icon-placeholder" />
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          {ex ? <div class="name">{ex.name}</div> : <div class="name pick">Pick an exercise</div>}
          <div class="small muted">
            {entry.repMin}–{entry.repMax} reps
            {ex && ` · ${MUSCLE_LABELS[ex.primary]}`}
          </div>
        </div>
        {!locked && (
          <button class="icon-btn danger" aria-label="Remove from this workout" onClick={() => removeEntry(entry.id)}>
            <IconTrash size={18} />
          </button>
        )}
      </div>
      {showChips && (
        <div class="pad" style={{ paddingBottom: 8 }}>
          {/* One scrolling line once an exercise is chosen; wrapped while nothing is, so every option is visible. */}
          <div class={`chips ${ex ? 'scroll' : ''}`}>
            {poolExercises.map((p) => (
              <button key={p.id} class={`chip ${p.id === ex?.id ? 'on' : ''}`} onClick={() => pickExercise(entry.id, p.id)}>
                {p.name}
              </button>
            ))}
            <button class="chip" onClick={() => setPickingOther(true)}>
              Other…
            </button>
          </div>
        </div>
      )}
      {ex && <LogBody key={ex.id} entry={entry} workout={workout} ex={ex} />}
      {pickingOther && (
        <ExercisePicker
          title="Do instead"
          onClose={() => setPickingOther(false)}
          onPick={(p) => {
            pickExercise(entry.id, p.id);
            setPickingOther(false);
          }}
        />
      )}
    </section>
  );
}

/**
 * One line of the set list. It is open until it is ticked; then `setId` points
 * at the logged set, whose numbers win over the ones kept here.
 */
interface Row extends PrefillRow {
  key: string;
  setId?: string;
}

let addedRows = 0;

/**
 * Rows the user changed, per entry and exercise. WHY outside the component:
 * shrinking the workout to the bar unmounts the cards, and numbers typed but
 * not ticked yet must still be there on reopening. Logged sets are saved in the
 * database anyway, so this memory only has to last until the app restarts.
 */
const keptRows = new Map<string, Row[]>();

function setsSummary(ref: Reference): string {
  return workingSets(ref.sets)
    .map((s) => fmtSet(s.weight, s.reps))
    .join(' · ');
}

function LogBody(props: { entry: Entry; workout: Workout; ex: Exercise }) {
  const { entry, workout, ex } = props;
  const nowIso = clock.nowIso();
  // Before the first set the bucket is a live prediction; after it, the stored value.
  const fatigue = entry.sets.length
    ? { score: entry.fatigueScore ?? 0, bucket: entry.fatigueBucket ?? 'fresh' }
    : preFatigue(workout, entry, ex, exercisesById.value, nowIso);
  const at = entryStart(entry) ?? nowIso;
  const last = findLastTimes(workouts.value, ex.id, fatigue.bucket, at, workout.id);
  const basis = basisOf(last);
  const basisWorking = basis ? workingSets(basis.sets) : [];

  // WHY null until the first change: every card exists from the start of the
  // workout, and the fatigue prediction (and with it "last time") still changes
  // while other exercises are done. Untouched rows follow it; from the first
  // edit on, the rows belong to the user.
  const keepKey = `${entry.id}:${ex.id}`;
  const [ownRows, showRows] = useState<Row[] | null>(() => {
    const kept = keptRows.get(keepKey);
    // Every logged set must have a row; otherwise the memory is outdated (the
    // debug reset swaps the workout but keeps its ids) and would hide sets.
    return kept && entry.sets.every((s) => kept.some((r) => r.setId === s.id)) ? kept : null;
  });
  const setOwnRows = (next: Row[]) => {
    keptRows.set(keepKey, next);
    showRows(next);
  };
  const logged = [...entry.sets].sort((a, b) => (a.loggedAt < b.loggedAt ? -1 : 1));
  const rows: Row[] = ownRows ?? [
    ...logged.map((s) => ({ key: s.id, setId: s.id, weight: s.weight, reps: s.reps, warmup: s.warmup })),
    ...prefillRows(basis, entry.repMin)
      .slice(logged.length)
      .map((r, i) => ({ ...r, key: `prefill-${i}` })),
  ];
  const patchRow = (key: string, patch: Partial<Row>) => setOwnRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  /** The check has two states and the row keeps its place in both: ticked is logged, not ticked is not. */
  const toggle = (row: Row, values: SetInput) => {
    // Close the keyboard if a number was still being typed.
    (document.activeElement as HTMLElement | null)?.blur();
    if (row.setId) {
      deleteSet(entry.id, row.setId);
      patchRow(row.key, { ...values, setId: undefined });
    } else {
      patchRow(row.key, { setId: logSet(entry.id, values) });
    }
  };
  const addRow = () => {
    const src = rows[rows.length - 1];
    const live = entry.sets.find((s) => s.id === src?.setId) ?? src;
    setOwnRows([...rows, { key: `added-${addedRows++}`, weight: live?.weight ?? 0, reps: live?.reps ?? entry.repMin, warmup: false }]);
  };

  const goUp = !!basis && readyToGoUp(basis.sets, entry.repMax);
  // Warmups show "W"; working sets count 1, 2, 3.
  let workingNo = 0;

  return (
    <div>
      <div class="refs">
        <div class="ref-line">
          <span class="label">Same state</span>
          <span>
            <span class={`badge ${fatigue.bucket === 'fresh' ? '' : 'warn'}`}>{BUCKET_LABELS[fatigue.bucket]}</span>{' '}
            {last.sameBucket ? (
              <span class="num">
                <span class="muted">{fmtShortDate(last.sameBucket.at)}</span> {setsSummary(last.sameBucket)}
              </span>
            ) : (
              <span class="faint">none yet</span>
            )}
          </span>
        </div>
        {last.anywhere && last.anywhere !== last.sameBucket && (
          <div class="ref-line">
            <span class="label">Last time</span>
            <span>
              <span class="badge">{BUCKET_LABELS[last.anywhere.bucket]}</span>{' '}
              <span class="num">
                <span class="muted">{fmtShortDate(last.anywhere.at)}</span> {setsSummary(last.anywhere)}
              </span>
            </span>
          </div>
        )}
        {/* The one suggestion that stays: it is the signal to pick a heavier weight today. */}
        {goUp && (
          <div class="ref-line accent">
            <span class="label">Ready to go up</span>
            <span class="num">set 1 reached {entry.repMax}</span>
          </div>
        )}
        {inspectMode.value && (
          <div class="inspect">
            fatigue score {fatigue.score.toFixed(2)} · bucket {fatigue.bucket} · basis {basis ? `${basis.bucket} ${fmtShortDate(basis.at)}` : 'none'}
          </div>
        )}
      </div>

      <div style={{ borderTop: '1px solid var(--line)' }}>
        {rows.map((r) => {
          const set = entry.sets.find((s) => s.id === r.setId);
          const { weight, reps, warmup } = set ?? r;
          const no = warmup ? null : ++workingNo;
          const change = (patch: Partial<SetInput>) => (set ? updateSet(entry.id, set.id, patch) : patchRow(r.key, patch));
          return (
            <div key={r.key}>
              <div class={`set-row ${set ? 'logged' : ''}`}>
                <SetNumber no={no} cmp={set && no ? compareSet(set, basisWorking[no - 1]) : null} onToggleWarmup={() => change({ warmup: !warmup })} />
                <NumberField label="Weight" unit="kg" value={weight} min={minWeightOf(ex)} onChange={(v) => change({ weight: v })} />
                <NumberField label="Reps" unit="reps" integer value={reps} onChange={(v) => change({ reps: v })} />
                {/* Only open rows can be removed: a logged set is unticked first, so one stray tap never loses it. */}
                {set ? (
                  <span />
                ) : (
                  <button class="icon-btn danger" aria-label="Remove set" onClick={() => setOwnRows(rows.filter((x) => x.key !== r.key))}>
                    <IconClose size={16} />
                  </button>
                )}
                <button class={`check ${set ? 'on' : ''}`} onClick={() => toggle(r, { weight, reps, warmup })} aria-label="Set done" aria-pressed={!!set}>
                  <IconCheck size={20} />
                </button>
              </div>
              {inspectMode.value && !warmup && (
                <div class="inspect" style={{ padding: '0 16px 6px 62px' }}>
                  e1RM {fmtKg(epley(weight, reps))} {reps > 12 ? '(over 12 reps: ignored by levels)' : ''}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <button class="add-set" onClick={addRow}>
        <IconPlus size={16} /> Add set
      </button>
    </div>
  );
}

/**
 * The number at the left of a set row. Tapping it switches between working set
 * and warmup ("W"), so no extra button is needed for that.
 */
export function SetNumber(props: { no: number | null; cmp?: ReturnType<typeof compareSet> | null; onToggleWarmup: () => void }) {
  const mark = props.cmp === 'better' ? '▲' : props.cmp === 'worse' ? '▼' : props.cmp === 'same' ? '=' : '';
  return (
    <button
      class={`set-no ${props.no === null ? 'w' : ''}`}
      onClick={props.onToggleWarmup}
      aria-pressed={props.no === null}
      aria-label={props.no === null ? 'Warmup set' : `Set ${props.no}, tap for warmup`}
    >
      <span class="num">{props.no ?? 'W'}</span>
      {mark && <span class={`mark ${props.cmp}`}>{mark}</span>}
    </button>
  );
}
