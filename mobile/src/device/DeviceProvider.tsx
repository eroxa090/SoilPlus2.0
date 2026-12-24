import { createContext, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { correctPh } from "@/domain/ph-correction";
import { useSettings } from "@/app-state/settings";
import { DeviceController, type DeviceState } from "./controller";
import { wifiLink } from "./wifi-link";

type Device = { state: DeviceState; find(): void; connect(address: string): void; stop(): void };

const Context = createContext<Device | null>(null);

export function DeviceProvider({ children }: { children: React.ReactNode }) {
  const { get, settings, update } = useSettings();
  const controller = useMemo(
    () => new DeviceController(wifiLink, { last: () => get().lastAddress, remember: (lastAddress) => update({ lastAddress }) }),
    [get, update],
  );
  const raw = useSyncExternalStore(controller.subscribe, controller.getState, controller.getState);

  // The farmer turned the device off by hand: do not start looking behind their back.
  const stopped = useRef(false);

  // Looks for the board by itself on opening and on every return, for instance from the hotspot
  // settings. A pocketed phone must not hold the socket or scan the network.
  useEffect(() => {
    const look = () => {
      const { status } = controller.getState();
      if (!stopped.current && (status === "idle" || status === "notFound")) void controller.find();
    };
    look();
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") look();
      else if (next === "background") controller.stop();
    });
    return () => {
      sub.remove();
      controller.stop();
    };
  }, [controller]);

  const device = useMemo<Device>(() => {
    const state: DeviceState =
      raw.status === "live" && raw.reading ? { ...raw, reading: { ...raw.reading, ph: correctPh(raw.reading.ph, settings.phCorrection) } } : raw;
    const start = (go: () => void) => {
      stopped.current = false;
      go();
    };
    return {
      state,
      find: () => start(() => void controller.find()),
      connect: (address) => start(() => controller.connect(address)),
      stop: () => {
        stopped.current = true;
        controller.stop();
      },
    };
  }, [raw, controller, settings.phCorrection]);

  return <Context.Provider value={device}>{children}</Context.Provider>;
}

export function useDevice() {
  const device = useContext(Context);
  if (!device) throw new Error("useDevice must be used inside <DeviceProvider>");
  return device;
}
