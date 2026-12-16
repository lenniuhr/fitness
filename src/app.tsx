// App shell: three tabs (Train, History, Plan), each with its own screen stack,
// and the running workout as a full-screen layer on top.

import { useEffect } from 'preact/hooks';
import { MAIN_PROFILE, debugEnabled, errorMessage, initialProfile, loadProfile, profileId, ready, reportError, settings } from './state/store';
import { selectTab, stacks, tab, type View } from './state/nav';
import { startWakeLockManager } from './state/wakeLock';
import { IconHistory, IconPlan, IconTrain } from './ui/icons';
import { TrainScreen } from './ui/screens/TrainScreen';
import { AnchorsScreen } from './ui/screens/AnchorsScreen';
import { HistoryScreen } from './ui/screens/HistoryScreen';
import { WorkoutDetail } from './ui/screens/WorkoutDetail';
import { ExerciseDetail } from './ui/screens/ExerciseDetail';
import { PlanScreen } from './ui/screens/PlanScreen';
import { TemplateEditor } from './ui/screens/TemplateEditor';
import { ExerciseEditor } from './ui/screens/ExerciseEditor';
import { SettingsScreen } from './ui/screens/SettingsScreen';
import { WorkoutBar, WorkoutLayer } from './ui/workout/WorkoutView';
import { RestWatcher } from './ui/workout/RestBar';
import { DebugPanel } from './debug/DebugPanel';
import { applyPalette, paletteReady } from './ui/palettes';

startWakeLockManager();

function renderView(v: View) {
  switch (v.kind) {
    case 'settings':
      return <SettingsScreen />;
    case 'anchors':
      return <AnchorsScreen />;
    case 'workoutDetail':
      return <WorkoutDetail id={v.id} />;
    case 'exerciseDetail':
      return <ExerciseDetail id={v.id} />;
    case 'templateEditor':
      return <TemplateEditor id={v.id} />;
    case 'exerciseEditor':
      return <ExerciseEditor id={v.id} />;
  }
}

function TabRoot() {
  switch (tab.value) {
    case 'train':
      return <TrainScreen />;
    case 'history':
      return <HistoryScreen />;
    case 'plan':
      return <PlanScreen />;
  }
}

export function App() {
  useEffect(() => {
    loadProfile(initialProfile()).catch(reportError);
    // Without this the phone may delete the training data when storage runs low.
    navigator.storage?.persist?.().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (ready.value) applyPalette(settings.value.palette).catch(reportError);
  }, [ready.value, settings.value.palette]);

  useEffect(() => {
    if (!errorMessage.value) return;
    const t = setTimeout(() => (errorMessage.value = null), 5000);
    return () => clearTimeout(t);
  }, [errorMessage.value]);

  // A failed profile load must not look like an endless spinner: show the error.
  if (!ready.value || !paletteReady.value) return <div class="empty">{errorMessage.value ? `Could not open the data: ${errorMessage.value}` : 'Loading…'}</div>;

  const stack = stacks.value[tab.value];
  const top = stack[stack.length - 1];

  return (
    <>
      {profileId.value !== MAIN_PROFILE && <div class="profile-banner">TEST PROFILE · {profileId.value.toUpperCase()}</div>}
      <div class="app">{top ? renderView(top) : <TabRoot />}</div>
      <WorkoutBar />
      <nav class="tabbar">
        <div class="tabbar-inner">
          <button class={tab.value === 'train' ? 'on' : ''} onClick={() => selectTab('train')}>
            <IconTrain />
            Train
          </button>
          <button class={tab.value === 'history' ? 'on' : ''} onClick={() => selectTab('history')}>
            <IconHistory />
            History
          </button>
          <button class={tab.value === 'plan' ? 'on' : ''} onClick={() => selectTab('plan')}>
            <IconPlan />
            Plan
          </button>
        </div>
      </nav>
      <WorkoutLayer />
      <RestWatcher />
      {debugEnabled.value && <DebugPanel />}
      {errorMessage.value && (
        <div class="toast" onClick={() => (errorMessage.value = null)}>
          {errorMessage.value}
        </div>
      )}
    </>
  );
}
