/** Longest frame we simulate. After a long pause the game resumes instead of jumping ahead. */
const MAX_DT = 1 / 20;

export interface LoopCallbacks {
  update(dt: number): void;
  render(): void;
}

export interface Loop {
  start(): void;
  stop(): void;
  destroy(): void;
}

/** Runs update(dt) and render() once per screen refresh. Pauses while the tab is hidden. */
export function createLoop({ update, render }: LoopCallbacks): Loop {
  let frameId = 0;
  let last = 0;
  let running = false;

  function frame(now: number) {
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
