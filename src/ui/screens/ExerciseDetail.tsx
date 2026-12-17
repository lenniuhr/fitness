// Exercise detail, reachable from anywhere: the full body figure, a chart of
// the best set per session, and every session's sets with its fatigue state.

import { useState } from 'preact/hooks';
import { entryStart } from '../../core/fatigue';
import { fmtKg, fmtSet, fmtShortDate } from '../../core/format';
import { ANCHOR_LABELS, bodyweightAt, epley } from '../../core/levels';
import { isOn, machineOf } from '../../core/machines';
import { sessionLine } from '../../core/sessionLine';
import { workingSets } from '../../core/suggest';
import { LOAD_TYPE_LABELS, MUSCLE_LABELS } from '../../core/types';
import { machineChoices, moveOpenSets } from '../../state/machines';
import { push } from '../../state/nav';
import { bodyweight, exercisesById, finishedWorkouts, inspectMode } from '../../state/store';
import { Battery } from '../Battery';
import { BodyIcon } from '../BodyIcon';
import { LineChart, type ChartPoint } from '../Chart';
import { Header, Screen } from '../components';
import { IconEdit } from '../icons';
import { MachineSheet } from '../MachineSheet';

export function ExerciseDetail(props: { id: string }) {
  const ex = exercisesById.value.get(props.id);
  const [picked, setPicked] = useState<{ id?: string }>();
  const [moving, setMoving] = useState(false);
  if (!ex) return <Header back title="Exercise" />;

  // Finished ones only: the running workout is changed in its own cards.
  const all = finishedWorkouts.value
    .flatMap((w) => w.entries.filter((e) => e.exerciseId === ex.id && workingSets(e.sets).length > 0).map((e) => ({ w, e, at: entryStart(e) ?? w.startedAt })))
    .sort((a, b) => (a.at < b.at ? 1 : -1));
  // One machine at a time, because their weights are not comparable; first the one used last.
  const machine = machineOf(ex, picked ? picked.id : all[0]?.e.machineId);
  const choices = machineChoices(ex);
  const onMachine = isOn(ex, machine?.id);
  const sessions = all.filter(({ e }) => onMachine(e));

  // Best set per session by estimated 1RM. Bodyweight lifts count the body too,
  // otherwise an unweighted pull-up would chart as zero.
  const points: ChartPoint[] = sessions.map(({ e, at }) => {
    let best = { v: -Infinity, label: '' };
    for (const s of workingSets(e.sets)) {
      const load = ex.loadType === 'bodyweight' ? (bodyweightAt(bodyweight.value, s.loggedAt) ?? 80) + s.weight : s.weight;
      const v = epley(load, s.reps);
      if (v > best.v) best = { v, label: fmtSet(s.weight, s.reps) };
    }
    return { t: Date.parse(at), y: best.v, detail: best.label };
  });

  return (
    <Screen
      back
      title={ex.name}
      right={
        <button class="icon-btn" onClick={() => push({ kind: 'exerciseEditor', id: ex.id })} aria-label="Edit exercise">
          <IconEdit size={20} />
        </button>
      }
    >
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', padding: '8px 16px' }}>
        <BodyIcon primary={ex.primary} secondary={ex.secondary} size={120} full />
        <div class="stack" style={{ gap: 6 }}>
          <div>
            <div class="tiny muted">PRIMARY</div>
            <div class="accent" style={{ fontWeight: 600 }}>
              {MUSCLE_LABELS[ex.primary]}
            </div>
          </div>
          {ex.secondary.length > 0 && (
            <div>
              <div class="tiny muted">SECONDARY</div>
              <div>{ex.secondary.map((m) => MUSCLE_LABELS[m]).join(', ')}</div>
            </div>
          )}
          <div>
            <div class="tiny muted">LOAD</div>
            <div class="small">{LOAD_TYPE_LABELS[ex.loadType]}</div>
          </div>
          {ex.anchor && <span class="badge">ANCHOR · {ANCHOR_LABELS[ex.anchor].toUpperCase()}</span>}
        </div>
      </div>

      {choices.length > 1 && (
        <div class="pad chips" style={{ paddingTop: 16 }}>
          {choices.map((m) => (
            <button key={m.id ?? ''} class={`chip ${m.id === machine?.id ? 'on' : ''}`} onClick={() => setPicked(m)} aria-pressed={m.id === machine?.id}>
              {m.name}
            </button>
          ))}
        </div>
      )}
      {choices.length > 1 && !machine && (
        <div class="pad" style={{ paddingTop: 12 }}>
          <button class="btn block" onClick={() => setMoving(true)}>
            Move these workouts to a machine
          </button>
        </div>
      )}
      {moving && (
        <MachineSheet
          ex={ex}
          forOpenSets
          onClose={() => setMoving(false)}
          onPick={(id) => {
            if (id) moveOpenSets(ex.id, id);
            setPicked({ id });
            setMoving(false);
          }}
        />
      )}

      <div class="section-label">Best set, estimated 1RM ({ex.loadType === 'bodyweight' ? 'incl. bodyweight' : 'kg'})</div>
      <div class="pad">
        <LineChart points={points} unit="kg" />
      </div>

      <div class="section-label">Sessions</div>
      <div class="list">
        {sessions.map(({ w, e, at }) => {
          const done = workingSets(e.sets);
          const line = sessionLine(done);
          return (
            <button
              key={e.id}
              class="list-row session"
              aria-label={`${fmtShortDate(at)}: ${done.map((s) => fmtSet(s.weight, s.reps)).join(', ')}`}
              onClick={() => push({ kind: 'workoutDetail', id: w.id })}
            >
              <span class="small muted">{fmtShortDate(at)}</span>
              <span class="num small muted">
                {ex.loadType === 'bodyweight' && line.weight === 0 ? (
                  <b>BW</b>
                ) : (
                  <>
                    <b>
                      {ex.loadType === 'bodyweight' && line.weight > 0 && '+'}
                      {fmtKg(line.weight).replace('-', '−')}
                    </b>{' '}
                    kg
                  </>
                )}
              </span>
              <span class="reps num">
                {line.sets.map((s, i) => (
                  <b key={i} class={s.lighter ? 'lighter' : ''}>
                    {s.reps}
                  </b>
                ))}
              </span>
              <Battery bucket={e.fatigueBucket ?? 'fresh'} />
              {inspectMode.value && (
                <span class="inspect">
                  fatigue {e.fatigueScore?.toFixed(2) ?? '–'} · best e1RM {fmtKg(Math.round(Math.max(...done.map((s) => epley(s.weight, s.reps))) * 10) / 10)}
                </span>
              )}
            </button>
          );
        })}
        {sessions.length === 0 && <div class="empty small">Not done yet.</div>}
      </div>
    </Screen>
  );
}
