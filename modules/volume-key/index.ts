import VolumeKey from "./src/VolumeKeyModule";

/**
 * While armed, volume-down presses do not change the volume and call
 * `onVolumeDown` instead (Android only; a no-op elsewhere). Returns a
 * function that disarms and unsubscribes.
 */
export function captureVolumeDown(onVolumeDown: () => void): () => void {
  const module = VolumeKey;
  if (!module) return () => {};
  const sub = module.addListener("onVolumeDown", onVolumeDown);
  module.setArmed(true);
  return () => {
    module.setArmed(false);
    sub.remove();
  };
}
