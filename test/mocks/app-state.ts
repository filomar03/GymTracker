import { AppState, type AppStateStatus } from "react-native";

/**
 * `AppState` with recorded listeners (design D10): `setAppState` delivers a
 * change to them, as the system would.
 */
type Listener = (state: AppStateStatus) => void;

const listeners = new Set<Listener>();

export function installAppStateFake(): void {
  listeners.clear();
  (AppState as { currentState: AppStateStatus }).currentState = "active";
  jest.spyOn(AppState, "addEventListener").mockImplementation((type, listener) => {
    if (type !== "change") return { remove() {} };
    listeners.add(listener as Listener);
    return {
      remove() {
        listeners.delete(listener as Listener);
      },
    };
  });
}

export function setAppState(state: AppStateStatus): void {
  (AppState as { currentState: AppStateStatus }).currentState = state;
  [...listeners].forEach((listener) => listener(state));
}

export function appStateListenerCount(): number {
  return listeners.size;
}
