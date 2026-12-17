// Home: the main level, below it the level of every muscle and the daily
// stretch, and the gear for settings. Workouts are started in the Workout tab.

import { fmtLevel } from '../../core/format';
import { ANCHOR_LABELS } from '../../core/levels';
import { totalSec } from '../../core/stretching';
import { push } from '../../state/nav';
import { anchorStatuses, buff, level, settings, uber } from '../../state/store';
import { stretching } from '../../state/stretch';
import { Screen } from '../components';
import { IconGear } from '../icons';
import { AnchorEmblem, LevelEmblem } from '../LevelEmblems';
import { StretchCard } from '../stretch/StretchChain';

export function HomeScreen() {
  const goal = settings.value.workoutsPerWeek;
  return (
    <Screen
      root
      title="Fitness"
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
      <div class="muscle-levels">
        {anchorStatuses.value.map((s) => (
          <button key={s.anchor} onClick={() => push({ kind: 'anchors', anchor: s.anchor })}>
            <AnchorEmblem anchor={s.anchor} level={s.level} size={64} stale={s.stale || !s.rated} />
            <b class="num">{fmtLevel(s.level)}</b>
            <span class="muted">{ANCHOR_LABELS[s.anchor]}</span>
          </button>
        ))}
      </div>
      {stretching.value.items.length > 0 && <StretchCard minutes={Math.round(totalSec(stretching.value) / 60)} />}
    </Screen>
  );
}
