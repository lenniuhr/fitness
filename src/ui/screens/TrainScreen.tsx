// Train (home): über ring, workout templates as large cards with the date each
// was last done, "Empty workout", the weekly counter and the gear for settings.
// No automatic "next workout" suggestion, on purpose.

import { fmtAgo } from '../../core/format';
import { workoutsThisWeek } from '../../core/week';
import type { Template } from '../../core/types';
import { openWorkout, push } from '../../state/nav';
import { activeWorkout, finishedWorkouts, nowMin, settings, sortedTemplates, uber, workouts } from '../../state/store';
import { startWorkout } from '../../state/workout';
import { Header } from '../components';
import { IconChevron, IconGear, IconPlus } from '../icons';
import { Ring } from '../Ring';

export function TrainScreen() {
  const now = new Date(nowMin.value);
  const done = workoutsThisWeek(workouts.value, now);
  const lastDone = new Map<string, string>();
  for (const w of finishedWorkouts.value) if (w.templateId && !lastDone.has(w.templateId)) lastDone.set(w.templateId, w.startedAt);

  const start = (t?: Template) => {
    // One workout at a time: a running workout is reopened instead of replaced.
    if (!activeWorkout.value) startWorkout(t);
    openWorkout();
  };

  return (
    <div>
      <Header
        title=""
        left={<span style={{ paddingLeft: 8, fontWeight: 700, fontSize: 17 }}>Fitness</span>}
        right={
          <button class="icon-btn" onClick={() => push({ kind: 'settings' })} aria-label="Settings">
            <IconGear />
          </button>
        }
      />
      <div class="ring-wrap">
        <button onClick={() => push({ kind: 'anchors' })} aria-label="Strength levels">
          <Ring level={uber.value} />
        </button>
      </div>
      <div class="week-counter">
        <b class="num">{done}</b> of <span class="num">{settings.value.weeklyTarget}</span> this week
      </div>

      <div class="section-label">Workouts</div>
      <div class="list">
        {sortedTemplates.value.map((t) => {
          const last = lastDone.get(t.id);
          const running = activeWorkout.value?.templateId === t.id;
          return (
            <button key={t.id} class="template-card" onClick={() => start(t)} disabled={!!activeWorkout.value && !running}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div class="name">{t.name}</div>
                <div class="small muted">
                  {running ? <span class="accent">Running now</span> : last ? `Last done ${fmtAgo(last, now)}` : 'Not done yet'}
                  {' · '}
                  {t.slots.length} slots
                </div>
              </div>
              <IconChevron class="chev" />
            </button>
          );
        })}
        {sortedTemplates.value.length === 0 && (
          <div class="empty small">
            No workouts planned yet. Build them in <b>Plan</b>, or start an empty workout.
          </div>
        )}
      </div>
      <div class="pad" style={{ marginTop: 20 }}>
        {activeWorkout.value && !activeWorkout.value.templateId ? (
          <button class="btn primary block" onClick={() => openWorkout()}>
            Resume workout
          </button>
        ) : (
          <button class="btn ghost block" onClick={() => start()} disabled={!!activeWorkout.value}>
            <IconPlus size={18} /> Empty workout
          </button>
        )}
      </div>
    </div>
  );
}
