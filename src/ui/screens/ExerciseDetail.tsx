// Exercise detail, reachable from anywhere: the full body figure, a chart of
// the best set per session, and every session's sets with its fatigue state.

import { entryStart } from '../../core/fatigue';
import { fmtDate, fmtKg, fmtSet } from '../../core/format';
import { ANCHOR_LABELS, bodyweightAt, epley } from '../../core/levels';
import { workingSets } from '../../core/suggest';
import { BUCKET_LABELS, LOAD_TYPE_LABELS, MUSCLE_LABELS } from '../../core/types';
import { push } from '../../state/nav';
import { bodyweight, exercisesById, inspectMode, workouts } from '../../state/store';
import { BodyIcon } from '../BodyIcon';
import { LineChart, type ChartPoint } from '../Chart';
import { Header } from '../components';
import { IconEdit } from '../icons';

export function ExerciseDetail(props: { id: string }) {
  const ex = exercisesById.value.get(props.id);
  if (!ex) return <Header back title="Exercise" />;

  const sessions = workouts.value
    .flatMap((w) => w.entries.filter((e) => e.exerciseId === ex.id && workingSets(e.sets).length > 0).map((e) => ({ w, e, at: entryStart(e) ?? w.startedAt })))
    .sort((a, b) => (a.at < b.at ? 1 : -1));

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
    <div>
      <Header
        back
        title={ex.name}
        right={
          <button class="icon-btn" onClick={() => push({ kind: 'exerciseEditor', id: ex.id })} aria-label="Edit exercise">
            <IconEdit size={20} />
          </button>
        }
      />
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
          {ex.note && (
            <div>
              <div class="tiny muted">DETAILS</div>
              <div class="small">{ex.note}</div>
            </div>
          )}
          {ex.anchor && <span class="badge accent">ANCHOR · {ANCHOR_LABELS[ex.anchor].toUpperCase()}</span>}
        </div>
      </div>

      <div class="section-label">Best set, estimated 1RM ({ex.loadType === 'bodyweight' ? 'incl. bodyweight' : 'kg'})</div>
      <div class="pad">
        <LineChart points={points} unit="kg" />
      </div>

      <div class="section-label">Sessions</div>
      <div class="list">
        {sessions.map(({ w, e, at }) => (
          <button key={e.id} class="list-row" onClick={() => push({ kind: 'workoutDetail', id: w.id })}>
            <div class="grow">
              <div class="row-between">
                <span class="name" style={{ fontWeight: 500 }}>
                  {fmtDate(at)}
                </span>
                <span class={`badge ${e.fatigueBucket && e.fatigueBucket !== 'fresh' ? 'warn' : ''}`}>{BUCKET_LABELS[e.fatigueBucket ?? 'fresh']}</span>
              </div>
              <div class="num" style={{ marginTop: 2 }}>
                {e.sets
                  .filter((s) => !s.warmup)
                  .map((s) => fmtSet(s.weight, s.reps))
                  .join('  ·  ')}
              </div>
              {inspectMode.value && (
                <div class="inspect">
                  fatigue {e.fatigueScore?.toFixed(2) ?? '–'} · best e1RM{' '}
                  {fmtKg(Math.round(Math.max(...workingSets(e.sets).map((s) => epley(s.weight, s.reps))) * 10) / 10)}
                </div>
              )}
            </div>
          </button>
        ))}
        {sessions.length === 0 && <div class="empty small">Not done yet.</div>}
      </div>
    </div>
  );
}
