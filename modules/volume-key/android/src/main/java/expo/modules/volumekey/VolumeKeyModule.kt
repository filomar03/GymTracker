package expo.modules.volumekey

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

const val VOLUME_DOWN_EVENT = "onVolumeDown"

/**
 * Lets JS take over the volume-down key for a while: when armed, volume-down
 * presses are consumed (the volume does not change and no volume UI shows)
 * and reported as [VOLUME_DOWN_EVENT]. Unarmed, the key behaves normally.
 * The key itself is intercepted by [VolumeKeyActivityHandler].
 */
class VolumeKeyModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("VolumeKey")

    Events(VOLUME_DOWN_EVENT)

    OnCreate { instance = this@VolumeKeyModule }

    OnDestroy {
      // A JS reload must not leave the volume key captured.
      armed = false
      if (instance === this@VolumeKeyModule) instance = null
    }

    Function("setArmed") { value: Boolean -> armed = value }
  }

  companion object {
    @Volatile
    var armed = false
      private set

    @Volatile
    private var instance: VolumeKeyModule? = null

    /** Report a volume-down press to JS; called by the activity handler. */
    fun emitVolumeDown() {
      instance?.sendEvent(VOLUME_DOWN_EVENT)
    }
  }
}
