import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { Store } from "@/data/store";
import { readSettings, type Settings } from "@/domain/settings";

const KEY = "settings";

export const loadSettings = async (store: Store, deviceLang: string | undefined) => readSettings(await store.setting(KEY), deviceLang);

type Value = { settings: Settings; get(): Settings; update(patch: Partial<Settings>): void };
const Context = createContext<Value | null>(null);

export function SettingsProvider({ store, initial, children }: { store: Store; initial: Settings; children: React.ReactNode }) {
  const [settings, set] = useState(initial);
  const current = useRef(initial);
  const get = useCallback(() => current.current, []);
  const update = useCallback(
    (patch: Partial<Settings>) => {
      current.current = { ...current.current, ...patch };
      set(current.current);
      // a setting that failed to save costs one tap next time; it is not worth stopping the farmer
      store.saveSetting(KEY, JSON.stringify(current.current)).catch(() => {});
    },
    [store],
  );
  const value = useMemo(() => ({ settings, get, update }), [settings, get, update]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSettings() {
  const value = useContext(Context);
  if (!value) throw new Error("useSettings must be used inside <SettingsProvider>");
  return value;
}
