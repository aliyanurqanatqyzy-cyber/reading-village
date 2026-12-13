/** Longest frame we simulate. After a long pause the game resumes instead of jumping ahead. */
const MAX_DT = 1 / 20;

/**
 * Runs update(dt) and render() once per screen refresh. Pauses while the tab is hidden.
 * @param {{ update: (dt: number) => void, render: () => void }} callbacks
 */
export function createLoop({ update, render }) {
  let frameId = 0;
  let last = 0;
  let running = false;

  function frame(now) {
    const dt = Math.min((now - last) / 1000, MAX_DT);
    last = now;
    update(dt);
    render();
    frameId = requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    frameId = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(frameId);
  }

  function onVisibilityChange() {
    if (document.hidden) stop();
    else start();
  }

  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    start,
    stop,
    destroy() {
      stop();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
