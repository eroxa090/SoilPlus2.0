import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { Store } from "@/data/store";
import { readSettings, type Settings } from "@/domain/settings";

const KEY = "settings";

export const loadSettings = async (store: Store, deviceLang: string | undefined) => readSettings(await store.setting(KEY), deviceLang);

type Value = { settings: Settings; get(): Settings; /** Takes effect at once. Resolves to false when the phone could not keep it for next time. */ update(patch: Partial<Settings>): Promise<boolean> };
const Context = createContext<Value | null>(null);

export function SettingsProvider({ store, initial, children }: { store: Store; initial: Settings; children: React.ReactNode }) {
  const [settings, set] = useState(initial);
  const current = useRef(initial);
  const get = useCallback(() => current.current, []);
  const update = useCallback(
    (patch: Partial<Settings>): Promise<boolean> => {
      current.current = { ...current.current, ...patch };
      set(current.current);
      return store.saveSetting(KEY, JSON.stringify(current.current)).then(
        () => true,
        () => false,
      );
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
