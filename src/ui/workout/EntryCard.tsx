// One exercise of the running workout, logged in place inside the workout list:
// a head with icon, name and rep range; the pool exercises as chips while the
// choice is still open; the two reference lines and today's suggestion; set
// rows prefilled from last time so confirming a set is one tap, ± to adjust,
// the keyboard only for odd values; partials and warmup as small toggles.
// WHY in place: the user wants the whole workout on one level, so choosing,
// ticking and adding sets never costs a navigation step mid-set.

import { useState } from 'preact/hooks';
import { clock } from '../../core/clock';
import { entryStart, preFatigue } from '../../core/fatigue';
import { fmtKg, fmtSet, fmtShortDate } from '../../core/format';
import { epley } from '../../core/levels';
import { basisOf, compareSet, findLastTimes, prefillRows, readyToGoUp, targetMet, workingSets, type PrefillRow, type Reference } from '../../core/suggest';
import { BUCKET_LABELS, MUSCLE_LABELS, type Entry, type Exercise, type LoadType, type SetLog, type Workout } from '../../core/types';
import { exercisesById, inspectMode, workouts } from '../../state/store';
import { deleteSet, logSet, pickExercise, removeEntry, updateSet, type SetInput } from '../../state/workout';
import { BodyIcon } from '../BodyIcon';
import { Stepper } from '../components';
import { ExercisePicker } from '../ExercisePicker';
import { IconCheck, IconPlus, IconTrash } from '../icons';

/** Weight steps per load type; the keyboard covers anything off this grid. */
export const WEIGHT_STEP: Record<LoadType, number> = { barbell: 2.5, dumbbell: 2, machine: 2.5, cable: 2.5, bodyweight: 2.5 };

/** Lengthened partials stay allowed on machines and isolation work, but not on these lifts (spec "Partials"). */
const NO_PARTIALS = new Set(['chest', 'hamstrings', 'quads']);

/** DOM id of an entry's card, so the list can scroll a card into view. */
export const entryDomId = (entryId: string) => `entry-${entryId}`;

/**
 * @param active marks the entry the user is working on (the one with the most
 * recent set); only its next row gets the accent, so a long list of cards
 * still shows one obvious "tap here next".
 */
export function EntryCard(props: { entry: Entry; workout: Workout; active: boolean }) {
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
          <button class="icon-btn" aria-label="Remove from this workout" onClick={() => removeEntry(entry.id)}>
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
      {ex && <LogBody key={ex.id} entry={entry} workout={workout} ex={ex} active={props.active} />}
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

interface PendingRow extends PrefillRow {
  key: number;
  partials?: number;
}

let rowKey = 0;

function setsSummary(ref: Reference): string {
  return workingSets(ref.sets)
    .map((s) => fmtSet(s.weight, s.reps, s.partials))
    .join(' · ');
}

function LogBody(props: { entry: Entry; workout: Workout; ex: Exercise; active: boolean }) {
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

  const [pending, setPending] = useState<PendingRow[]>(() => {
    const pre = prefillRows(basis, entry.repMin);
    const remaining = entry.sets.length ? pre.slice(entry.sets.length) : pre;
    return remaining.map((r) => ({ ...r, key: rowKey++ }));
  });

  const step = WEIGHT_STEP[ex.loadType];
  const minWeight = ex.loadType === 'bodyweight' ? -150 : 0;
  const allowPartials = !(ex.anchor && NO_PARTIALS.has(ex.anchor));
  const logged = [...entry.sets].sort((a, b) => (a.loggedAt < b.loggedAt ? -1 : 1));

  const confirm = (row: PendingRow) => {
    const input: SetInput = { weight: row.weight, reps: row.reps, warmup: row.warmup, partials: row.partials };
    logSet(entry.id, input);
    setPending((p) => p.filter((r) => r.key !== row.key));
  };
  const unlog = (s: SetLog) => {
    deleteSet(entry.id, s.id);
    setPending((p) => [{ weight: s.weight, reps: s.reps, warmup: s.warmup, partials: s.partials, key: rowKey++ }, ...p]);
  };
  const addRow = () => {
    const src = pending[pending.length - 1] ?? logged[logged.length - 1];
    setPending((p) => [...p, { weight: src?.weight ?? 0, reps: src?.reps ?? entry.repMin, warmup: false, key: rowKey++ }]);
  };

  // Working-set numbering: warmups show "W", working sets count 1, 2, 3 across logged and pending rows.
  let workingNo = 0;
  const loggedWorking = workingSets(logged);
  const doneTarget = loggedWorking.length > 0 && targetMet(logged, basis);
  const goUpNext = readyToGoUp(logged, entry.repMax);
  const goUpToday = !!basis && readyToGoUp(basis.sets, entry.repMax) && loggedWorking.length === 0;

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
        {inspectMode.value && (
          <div class="inspect">
            fatigue score {fatigue.score.toFixed(2)} · bucket {fatigue.bucket} · basis {basis ? `${basis.bucket} ${fmtShortDate(basis.at)}` : 'none'}
          </div>
        )}
      </div>

      {goUpToday && <div class="hint">Set 1 reached {entry.repMax} last time. Ready to go up.</div>}
      {!goUpToday && !doneTarget && !goUpNext && (
        <div class="hint quiet">{basis ? 'Aim for one more rep on any set.' : 'No history in this state yet. Pick a starting weight.'}</div>
      )}
      {goUpNext && <div class="hint">Set 1 hit {entry.repMax}. Go up next time.</div>}
      {doneTarget && !goUpNext && <div class="hint">One more rep than last time. Target met.</div>}

      <div style={{ marginTop: 8, borderTop: '1px solid var(--line)' }}>
        {logged.map((s) => {
          const label = s.warmup ? 'W' : String(++workingNo);
          const cmp = s.warmup ? null : compareSet(s, basisWorking[workingNo - 1]);
          return (
            <SetRow
              key={s.id}
              label={label}
              row={s}
              logged
              next={false}
              cmp={cmp}
              step={step}
              minWeight={minWeight}
              allowPartials={allowPartials}
              onChange={(patch) => updateSet(entry.id, s.id, patch)}
              onCheck={() => unlog(s)}
            />
          );
        })}
        {pending.map((r, i) => {
          const label = r.warmup ? 'W' : String(++workingNo);
          return (
            <SetRow
              key={r.key}
              label={label}
              row={r}
              logged={false}
              next={props.active && i === 0}
              cmp={null}
              step={step}
              minWeight={minWeight}
              allowPartials={allowPartials}
              onChange={(patch) => setPending((p) => p.map((x) => (x.key === r.key ? { ...x, ...patch } : x)))}
              onCheck={() => confirm(r)}
              onRemove={() => setPending((p) => p.filter((x) => x.key !== r.key))}
            />
          );
        })}
      </div>
      <button class="add-set" onClick={addRow}>
        <IconPlus size={16} /> Add set
      </button>
    </div>
  );
}

function SetRow(props: {
  label: string;
  row: { weight: number; reps: number; warmup: boolean; partials?: number };
  logged: boolean;
  next: boolean;
  cmp: ReturnType<typeof compareSet> | null;
  step: number;
  minWeight: number;
  allowPartials: boolean;
  onChange: (patch: Partial<SetInput>) => void;
  onCheck: () => void;
  onRemove?: () => void;
}) {
  const { row } = props;
  const hasPartials = (row.partials ?? 0) > 0;
  const cmpMark = props.cmp === 'better' ? '▲' : props.cmp === 'worse' ? '▼' : props.cmp === 'same' ? '=' : '';
  return (
    <>
      <div class={`set-row ${props.logged ? 'logged' : ''} ${props.next ? 'next' : ''}`}>
        <div class={`idx ${row.warmup ? 'w' : ''}`}>
          <div class="num">{props.label}</div>
          {cmpMark && (
            <div class="tiny" style={{ color: props.cmp === 'better' ? 'var(--accent)' : 'var(--faint)' }}>
              {cmpMark}
            </div>
          )}
        </div>
        <Stepper value={row.weight} step={props.step} min={props.minWeight} unit="kg" onChange={(v) => props.onChange({ weight: v })} />
        <Stepper value={row.reps} step={1} min={0} unit="reps" decimals={false} format={(v) => String(v)} onChange={(v) => props.onChange({ reps: v })} />
        <div class="toggles">
          <button class={`mini-toggle ${row.warmup ? 'on' : ''}`} onClick={() => props.onChange({ warmup: !row.warmup })} aria-label="Warmup">
            W
          </button>
          {props.allowPartials ? (
            <button class={`mini-toggle ${hasPartials ? 'on' : ''}`} onClick={() => props.onChange({ partials: hasPartials ? undefined : 2 })} aria-label="Partial reps">
              P
            </button>
          ) : (
            props.onRemove && (
              <button class="mini-toggle" onClick={props.onRemove} aria-label="Remove row">
                ×
              </button>
            )
          )}
        </div>
        <button class={`check ${props.logged ? 'on' : ''}`} onClick={props.onCheck} aria-label={props.logged ? 'Undo set' : 'Log set'}>
          <IconCheck size={20} />
        </button>
      </div>
      {hasPartials && (
        <div class="partials-row">
          <span>Partial reps</span>
          <div style={{ width: 130 }}>
            <Stepper value={row.partials ?? 0} step={1} min={0} decimals={false} format={(v) => String(v)} onChange={(v) => props.onChange({ partials: v > 0 ? v : undefined })} />
          </div>
          <span class="faint">ignored by levels</span>
        </div>
      )}
      {inspectMode.value && !row.warmup && (
        <div class="inspect" style={{ padding: '0 16px 6px 50px' }}>
          e1RM {fmtKg(epley(row.weight, row.reps))} {row.reps > 12 ? '(over 12 reps: ignored by levels)' : ''}
        </div>
      )}
    </>
  );
}
