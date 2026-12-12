// Short summary after "Finish": duration, sets, how many exercises beat last
// time, and any anchor level that moved. Deliberately no total volume (spec).

import { clock } from '../../core/clock';
import { fmtClock, fmtDate, fmtLevel } from '../../core/format';
import { ANCHOR_LABELS, allAnchorStatuses, tierName } from '../../core/levels';
import { basisOf, findLastTimes, targetMet, workingSets } from '../../core/suggest';
import { entryStart } from '../../core/fatigue';
import { summaryWorkoutId, workoutOpen, loggingEntryId } from '../../state/nav';
import { bodyweight, exercises, exercisesById, workouts } from '../../state/store';

export function Summary(props: { workoutId: string }) {
  const w = workouts.value.find((x) => x.id === props.workoutId);
  const close = () => {
    summaryWorkoutId.value = null;
    loggingEntryId.value = null;
    workoutOpen.value = false;
  };
  if (!w) {
    return (
      <div class="empty">
        <button class="btn" onClick={close}>
          Close
        </button>
      </div>
    );
  }
  const now = clock.now();
  const duration = ((w.finishedAt ? Date.parse(w.finishedAt) : now.getTime()) - Date.parse(w.startedAt)) / 1000;
  const sets = w.entries.reduce((n, e) => n + workingSets(e.sets).length, 0);
  const beaten = w.entries.filter((e) => {
    if (!e.exerciseId) return false;
    const last = findLastTimes(workouts.value, e.exerciseId, e.fatigueBucket ?? 'fresh', entryStart(e) ?? w.startedAt, w.id);
    return targetMet(e.sets, basisOf(last));
  }).length;

  const before = allAnchorStatuses(exercises.value, workouts.value.filter((x) => x.id !== w.id), bodyweight.value, now);
  const after = allAnchorStatuses(exercises.value, workouts.value, bodyweight.value, now);
  const moved = after.filter((a, i) => Math.abs(a.level - before[i].level) >= 0.05 || (a.rated && !before[i].rated));

  return (
    <div>
      <div style={{ padding: 'calc(24px + var(--safe-top)) 16px 8px' }}>
        <div class="tiny muted">WORKOUT DONE</div>
        <div class="large-title" style={{ margin: '4px 0' }}>
          {w.name}
        </div>
        <div class="muted small">{fmtDate(w.startedAt, true)}</div>
      </div>
      <div class="stat-grid" style={{ marginTop: 16 }}>
        <div>
          <div class="v num">{fmtClock(duration)}</div>
          <div class="k">duration</div>
        </div>
        <div>
          <div class="v num">{sets}</div>
          <div class="k">working sets</div>
        </div>
        <div>
          <div class="v num">
            {beaten}
            <span class="muted" style={{ fontSize: 16 }}>/{w.entries.length}</span>
          </div>
          <div class="k">beat last time</div>
        </div>
      </div>
      {moved.length > 0 && (
        <>
          <div class="section-label">Levels</div>
          <div class="list">
            {moved.map((a) => {
              const b = before.find((x) => x.anchor === a.anchor)!;
              return (
                <div key={a.anchor} class="list-row">
                  <span class="grow name">{ANCHOR_LABELS[a.anchor]}</span>
                  <span class="num muted">{b.rated ? fmtLevel(b.level) : 'unrated'}</span>
                  <span class="faint">→</span>
                  <span class="num accent" style={{ fontWeight: 700 }}>
                    {fmtLevel(a.level)}
                  </span>
                  <span class="small muted">{tierName(a.level)}</span>
                </div>
              );
            })}
          </div>
        </>
      )}
      <div class="section-label">Exercises</div>
      <div class="list">
        {w.entries.map((e) => (
          <div key={e.id} class="list-row">
            <span class="grow">
              <div class="name">{exercisesById.value.get(e.exerciseId ?? '')?.name ?? 'Unknown'}</div>
              <div class="sub num">
                {workingSets(e.sets)
                  .map((s) => `${s.weight}×${s.reps}`)
                  .join('  ')}
              </div>
            </span>
          </div>
        ))}
      </div>
      <div class="pad" style={{ marginTop: 24 }}>
        <button class="btn primary block" onClick={close}>
          Done
        </button>
      </div>
    </div>
  );
}
