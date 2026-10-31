/**
 * The local volume-key module (design D10): `captureVolumeDown` records the
 * armed callback; `pressVolumeDown` fires it, `isVolumeArmed` reports it.
 */
let armed: (() => void) | null = null;

export function captureVolumeDown(onVolumeDown: () => void): () => void {
  armed = onVolumeDown;
  return () => {
    if (armed === onVolumeDown) armed = null;
  };
}

export function pressVolumeDown(): void {
  armed?.();
}

export function isVolumeArmed(): boolean {
  return armed !== null;
}

export function resetVolumeKey(): void {
  armed = null;
}
