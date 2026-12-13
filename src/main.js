import '@fontsource/alegreya/600.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/controls.css';

import { createGame } from './game/engine.js';
import { getSeason } from './game/season.js';

const params = new URLSearchParams(window.location.search);
const debug = params.has('debug');
const fpsElement = document.getElementById('fps');
fpsElement.hidden = !debug;

const game = createGame(document.getElementById('game'), {
  season: getSeason(new Date(), params.get('season')),
  debug,
  fpsElement: debug ? fpsElement : null,
});

// During development Vite reloads modules; stop the old game so two never run at once
if (import.meta.hot) import.meta.hot.dispose(() => game.destroy());
