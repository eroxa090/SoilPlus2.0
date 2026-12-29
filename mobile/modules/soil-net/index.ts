import * as Network from "expo-network";
import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

/**
 * Two questions JavaScript cannot ask on Android: which networks is this phone
 * on (as a hotspot, not only as a client), and is anyone at this address. Not
 * there in Expo Go, in the browser and on iPhone. An iPhone does not need it:
 * its hotspot always hands out the same thirteen addresses.
 */
type SoilNet = { addresses(): string[]; portAnswers(host: string, port: number, timeoutMs: number): Promise<boolean> };
const native = requireOptionalNativeModule<SoilNet>("SoilNet");

export const canAskPorts = native !== null;
export const isIphone = Platform.OS === "ios";

/** This phone's addresses. Empty when the system will not say: discovery then tries the usual hotspot networks. */
export async function ownAddresses(): Promise<string[]> {
  try {
    if (native) return native.addresses();
    const ip = await Network.getIpAddressAsync();
    return ip && ip !== "0.0.0.0" ? [ip] : [];
  } catch {
    return [];
  }
}

/** Without the native module nobody can tell in advance, so every address is worth a try. */
export const portAnswers = async (host: string, port: number): Promise<boolean> => (native ? native.portAnswers(host, port, 1500) : true);
