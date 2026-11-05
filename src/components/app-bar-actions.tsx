import { useRoute } from "expo-router";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";

/**
 * The actions a screen puts in its app bar, by route key. A screen registers
 * them with `useAppBarActions`; the screen's `AppBar` reads them back. Used
 * instead of the `headerRight` option, which a stack would also render in its
 * own (hidden) native header.
 */
const actions = new Map<string, ReactNode>();
const listeners = new Set<() => void>();

function publish() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Show `node` as the app bar actions of the calling screen while it is mounted. */
export function useAppBarActions(node: ReactNode) {
  const { key } = useRoute();
  useEffect(() => {
    actions.set(key, node);
    publish();
  });
  useEffect(
    () => () => {
      actions.delete(key);
      publish();
    },
    [key],
  );
}

/** The actions registered for route `key`, kept current. */
export function useRegisteredActions(key: string): ReactNode {
  return useSyncExternalStore(
    subscribe,
    () => actions.get(key),
    () => undefined,
  );
}
