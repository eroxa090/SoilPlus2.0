package expo.modules.soilnet

import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.IOException
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.Socket

class SoilNetModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SoilNet")

    // Every IPv4 address of this phone except mobile data. As a hotspot the phone has one
    // on ap0, wlan1, swlan0 or similar; the name differs by maker, so mobile is left out instead.
    Function("addresses") {
      NetworkInterface.getNetworkInterfaces()?.toList().orEmpty()
        .filter { it.isUp && !it.isLoopback && !it.isPointToPoint && !MOBILE.containsMatchIn(it.name) }
        .flatMap { it.inetAddresses.toList() }
        .filterIsInstance<Inet4Address>()
        .mapNotNull { it.hostAddress }
    }

    AsyncFunction("portAnswers") Coroutine { host: String, port: Int, timeoutMs: Int ->
      withContext(Dispatchers.IO) {
        try {
          Socket().use { it.connect(InetSocketAddress(host, port), timeoutMs) }
          true
        } catch (_: IOException) {
          false
        }
      }
    }
  }

  companion object {
    private val MOBILE = Regex("^(rmnet|ccmni|pdp|ppp|tun|v4-|clat|dummy)")
  }
}
