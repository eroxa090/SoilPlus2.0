import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { Store } from "@/data/store";
import type { Plot } from "@/domain/model";
import { useSettings } from "./settings";

type Value = {
  store: Store;
  plots: Plot[];
  /** The plot in work: the chosen one, or the first. Null only when there are none. */
  current: Plot | null;
  choose(id: string): void;
  save(plot: Plot): Promise<void>;
  remove(id: string): Promise<void>;
};
const Context = createContext<Value | null>(null);

export function PlotsProvider({ store, initial, children }: { store: Store; initial: Plot[]; children: React.ReactNode }) {
  const [plots, setPlots] = useState(initial);
  const { settings, update } = useSettings();
  const choose = useCallback((plotId: string) => void update({ plotId }), [update]);
  const save = useCallback(
    async (plot: Plot) => {
      await store.savePlot(plot);
      setPlots(await store.plots());
    },
    [store],
  );
  const remove = useCallback(
    async (id: string) => {
      await store.deletePlot(id);
      setPlots(await store.plots());
    },
    [store],
  );
  const current = plots.find((p) => p.id === settings.plotId) ?? plots[0] ?? null;
  const value = useMemo(() => ({ store, plots, current, choose, save, remove }), [store, plots, current, choose, save, remove]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePlots() {
  const value = useContext(Context);
  if (!value) throw new Error("usePlots must be used inside <PlotsProvider>");
  return value;
}
