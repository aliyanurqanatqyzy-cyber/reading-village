export type Listener<S> = (state: S, previous: S) => void;

export interface Store<S, A> {
  getState(): S;
  dispatch(action: A): void;
  /** Calls the listener after every change. Returns a function that unsubscribes. */
  subscribe(listener: Listener<S>): () => void;
}

/**
 * A tiny store in the spirit of Redux: one state object, changed only through actions.
 * Listeners run only when the reducer returns a new object.
 */
export function createStore<S, A>(
  reducer: (state: S, action: A) => S,
  initialState: S,
): Store<S, A> {
  let state = initialState;
  let dispatching = false;
  const listeners = new Set<Listener<S>>();

  return {
    getState: () => state,

    dispatch(action) {
      if (dispatching) throw new Error('Reducers must not dispatch actions.');
      const previous = state;
      try {
        dispatching = true;
        state = reducer(state, action);
      } finally {
        dispatching = false;
      }
      if (state !== previous) {
        for (const listener of [...listeners]) listener(state, previous);
      }
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
