// History: the finished workouts by date, each editable afterwards. "Finish"
// ends here too, with the new workout sliding into the list. The history of one
// exercise is in its details, under Plan.

import { fmtDate } from '../../core/format';
import { arrivingWorkoutId, push } from '../../state/nav';
import { finishedWorkouts } from '../../state/store';
import { Screen } from '../components';
import { IconChevron } from '../icons';

export function HistoryScreen() {
  return (
    <Screen title="History">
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
        const minutes = Math.round((Date.parse(w.finishedAt ?? w.startedAt) - Date.parse(w.startedAt)) / 60_000);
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
                    {fmtDate(w.startedAt)} · {minutes} min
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
