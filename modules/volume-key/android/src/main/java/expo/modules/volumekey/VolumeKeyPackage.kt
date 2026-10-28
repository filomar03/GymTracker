package expo.modules.volumekey

import android.content.Context
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityHandler

class VolumeKeyPackage : Package {
  override fun createReactActivityHandlers(activityContext: Context?): List<ReactActivityHandler> {
    return listOf(VolumeKeyActivityHandler())
  }
}
