// Profile: the workout time per week, and below it the finished workouts by
// date, each editable afterwards. "Finish" ends here too, with the new workout
// sliding into the list. The history of one exercise is in its details.

import { fmtDate, fmtMinutes } from '../../core/format';
import { arrivingWorkoutId, push } from '../../state/nav';
import { weeklyMinutes } from '../../core/weeks';
import { finishedWorkouts, nowMin } from '../../state/store';
import { Screen } from '../components';
import { IconChevron } from '../icons';
import { WeekChart } from '../WeekChart';

/** About three months, as many bars as stay easy to tap on a phone. */
const WEEKS = 12;

export function ProfileScreen() {
  return (
    <Screen root title="Profile">
      {finishedWorkouts.value.length > 0 && <WeekChart weeks={weeklyMinutes(finishedWorkouts.value, new Date(nowMin.value), WEEKS)} />}
      <WorkoutList />
    </Screen>
  );
}

function WorkoutList() {
  const list = finishedWorkouts.value;
  if (list.length === 0) return <div class="empty">Finished workouts show up here.</div>;
  let month = '';
  return (
    <div>
      {list.map((w) => {
        const d = new Date(w.startedAt);
        const m = d.toLocaleString('en', { month: 'long', year: 'numeric' });
        const header = m !== month ? m : null;
        month = m;
        return (
          <div key={w.id}>
            {header && <div class="section-label">{header}</div>}
            <div
              class={w.id === arrivingWorkoutId.value ? 'arriving' : undefined}
              // The row inside has a shorter animation, whose end comes through here as well.
              onAnimationEnd={(e) => {
                if (e.target === e.currentTarget) arrivingWorkoutId.value = null;
              }}
            >
              <button class="list-row" onClick={() => push({ kind: 'workoutDetail', id: w.id })}>
                <div class="grow">
                  <div class="name">{w.name}</div>
                  <div class="sub num">
                    {fmtDate(w.startedAt)} · {fmtMinutes(w)}
                  </div>
                </div>
                <IconChevron class="chev" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
