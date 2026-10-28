import { NativeModule, requireOptionalNativeModule } from "expo";

type VolumeKeyEvents = {
  onVolumeDown: () => void;
};

declare class VolumeKeyModule extends NativeModule<VolumeKeyEvents> {
  setArmed(armed: boolean): void;
}

/** Null where the native module does not exist (iOS, web). */
export default requireOptionalNativeModule<VolumeKeyModule>("VolumeKey");
