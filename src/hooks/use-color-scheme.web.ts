import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

// Module-level hydration flag: true once a client component has mounted.
let hasHydrated = false;

function subscribe(onStoreChange: () => void) {
  if (!hasHydrated) {
    hasHydrated = true;
    onStoreChange();
  }
  return () => {};
}

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web.
 * useSyncExternalStore avoids calling setState directly within an effect.
 */
export function useColorScheme() {
  const colorScheme = useRNColorScheme();
  const hydrated = useSyncExternalStore(subscribe, () => hasHydrated, () => false);

  if (hydrated) {
    return colorScheme;
  }

  return 'light';
}
