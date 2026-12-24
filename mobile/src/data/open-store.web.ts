import type { Measurement, Plot } from "@/domain/model";
import type { Store } from "./store";

/** For looking at the app in a browser during development. Phones use SQLite. */
type Data = { plots: Plot[]; measurements: Measurement[]; settings: Record<string, string> };
const KEY = "soilplus-app";

export async function openStore(): Promise<Store> {
  const data: Data = { plots: [], measurements: [], settings: {}, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  const save = async () => localStorage.setItem(KEY, JSON.stringify(data));
  return {
    plots: async () => [...data.plots].sort((a, b) => a.createdAt - b.createdAt),
    savePlot: (p) => ((data.plots = [...data.plots.filter((x) => x.id !== p.id), p]), save()),
    deletePlot: (id) => ((data.plots = data.plots.filter((p) => p.id !== id)), (data.measurements = data.measurements.filter((m) => m.plotId !== id)), save()),
    measurements: async (plotId) => data.measurements.filter((m) => m.plotId === plotId).sort((a, b) => b.at - a.at),
    addMeasurement: (m) => (data.measurements.push(m), save()),
    deleteMeasurement: (id) => ((data.measurements = data.measurements.filter((m) => m.id !== id)), save()),
    setting: async (key) => data.settings[key] ?? null,
    saveSetting: (key, value) => ((data.settings[key] = value), save()),
  };
}
