package expo.modules.volumekey

import android.view.KeyEvent
import expo.modules.core.interfaces.ReactActivityHandler

/**
 * Consumes volume-down while [VolumeKeyModule] is armed. Returning true from
 * the activity's key callbacks stops the window from adjusting the volume.
 * Only the first key-down of a press is reported; key repeats and the
 * key-up are consumed silently.
 */
class VolumeKeyActivityHandler : ReactActivityHandler {
  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    if (keyCode != KeyEvent.KEYCODE_VOLUME_DOWN || !VolumeKeyModule.armed) return false
    if ((event?.repeatCount ?: 0) == 0) VolumeKeyModule.emitVolumeDown()
    return true
  }

  override fun onKeyUp(keyCode: Int, event: KeyEvent): Boolean =
    keyCode == KeyEvent.KEYCODE_VOLUME_DOWN && VolumeKeyModule.armed
}
