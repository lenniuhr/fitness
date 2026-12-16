// Train (home): the main level, the routines as large cards with the date each
// was last done, "Empty workout" and the gear for settings.
// No automatic "next workout" suggestion, on purpose.

import { fmtAgo, fmtLevel } from '../../core/format';
import type { Template } from '../../core/types';
import { openWorkout, push } from '../../state/nav';
import { activeWorkout, finishedWorkouts, buff, level, nowMin, settings, sortedTemplates, uber } from '../../state/store';
import { startWorkout } from '../../state/workout';
import { Screen } from '../components';
import { LevelEmblem } from '../LevelEmblems';
import { IconChevron, IconGear, IconPlus } from '../icons';

export function TrainScreen() {
  const now = new Date(nowMin.value);
  const goal = settings.value.workoutsPerWeek;
  const lastDone = new Map<string, string>();
  for (const w of finishedWorkouts.value) if (w.templateId && !lastDone.has(w.templateId)) lastDone.set(w.templateId, w.startedAt);

  const start = (t?: Template) => {
    // One workout at a time: a running workout is reopened instead of replaced.
    if (!activeWorkout.value) startWorkout(t);
    openWorkout();
  };

  return (
    <Screen
      title=""
      left={<span style={{ paddingLeft: 8, fontWeight: 700, fontSize: 17 }}>Fitness</span>}
      right={
        <button class="icon-btn" onClick={() => push({ kind: 'settings' })} aria-label="Settings">
          <IconGear />
        </button>
      }
    >
      <div class="level-wrap">
        <button
          onClick={() => push({ kind: 'anchors' })}
          aria-label={`Level ${fmtLevel(level.value)}, ${buff.value.done} of ${goal} workouts this week, show all strength levels`}
        >
          <LevelEmblem level={level.value} strength={uber.value} buff={buff.value} goal={goal} />
        </button>
      </div>

      <div class="section-label">Routines</div>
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
                </div>
              </div>
              <IconChevron class="chev" />
            </button>
          );
        })}
        {sortedTemplates.value.length === 0 && (
          <div class="empty small">
            No routines yet. Build them in <b>Plan</b>, or start an empty workout.
          </div>
        )}
      </div>
      <div class="pad" style={{ marginTop: 20 }}>
        {activeWorkout.value && !activeWorkout.value.templateId ? (
          <button class="btn primary block" onClick={() => openWorkout()}>
            Resume workout
          </button>
        ) : (
          <button class="btn block" onClick={() => start()} disabled={!!activeWorkout.value}>
            <IconPlus size={18} /> Empty workout
          </button>
        )}
      </div>
    </Screen>
  );
}
