// History: the finished workouts by date, each editable afterwards. The history
// of one exercise is in its details, under Plan.

import { fmtClock, fmtDate } from '../../core/format';
import { workingSets } from '../../core/suggest';
import { push } from '../../state/nav';
import { finishedWorkouts } from '../../state/store';
import { Header } from '../components';
import { IconChevron } from '../icons';

export function HistoryScreen() {
  return (
    <div>
      <Header title="History" />
      <WorkoutList />
    </div>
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
        const sets = w.entries.reduce((n, e) => n + workingSets(e.sets).length, 0);
        const dur = w.finishedAt ? (Date.parse(w.finishedAt) - Date.parse(w.startedAt)) / 1000 : 0;
        return (
          <div key={w.id}>
            {header && <div class="section-label">{header}</div>}
            <button class="list-row" onClick={() => push({ kind: 'workoutDetail', id: w.id })}>
              <div class="grow">
                <div class="name">{w.name}</div>
                <div class="sub num">
                  {fmtDate(w.startedAt)} · {w.entries.length} {w.entries.length === 1 ? 'exercise' : 'exercises'} · {sets} sets · {fmtClock(dur)}
                </div>
              </div>
              <IconChevron class="chev" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
