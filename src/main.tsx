import { render } from 'preact';
import { App } from './app';
import { DEFAULT_SETTINGS } from './core/types';
import { setColours } from './ui/palettes';
import './styles.css';

// The chosen colours come with the profile; until then the default ones.
setColours(DEFAULT_SETTINGS.palette);

render(<App />, document.getElementById('app')!);
