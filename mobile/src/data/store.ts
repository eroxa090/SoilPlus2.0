import type { Measurement, Plot } from "@/domain/model";

/** Everything the app remembers. On a phone this is SQLite (sqlite-store.ts). */
export interface Store {
  plots(): Promise<Plot[]>;
  savePlot(plot: Plot): Promise<void>;
  /** Removes the plot together with its measurements. */
  deletePlot(id: string): Promise<void>;
  /** Newest first. */
  measurements(plotId: string): Promise<Measurement[]>;
  addMeasurement(m: Measurement): Promise<void>;
  deleteMeasurement(id: string): Promise<void>;
  setting(key: string): Promise<string | null>;
  saveSetting(key: string, value: string): Promise<void>;
}
