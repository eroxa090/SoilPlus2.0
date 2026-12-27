import * as SQLite from "expo-sqlite";
import type { Measurement, Plot } from "@/domain/model";
import type { Store } from "./store";

/** Append a step to change the schema; never edit one that has shipped. */
const MIGRATIONS = [
  `CREATE TABLE plots (id TEXT PRIMARY KEY, name TEXT NOT NULL, crop_id TEXT NOT NULL, area REAL NOT NULL, unit TEXT NOT NULL, created_at INTEGER NOT NULL);
   CREATE TABLE measurements (id TEXT PRIMARY KEY, plot_id TEXT NOT NULL REFERENCES plots(id) ON DELETE CASCADE, at INTEGER NOT NULL, crop_id TEXT NOT NULL, temp REAL NOT NULL, ph REAL NOT NULL, tds REAL NOT NULL, moist REAL NOT NULL, litres REAL NOT NULL);
   CREATE INDEX measurements_by_plot ON measurements (plot_id, at DESC);
   CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);`,
  `ALTER TABLE measurements ADD COLUMN times INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE measurements ADD COLUMN tds_unsure INTEGER NOT NULL DEFAULT 0;`,
];

type PlotRow = { id: string; name: string; crop_id: string; area: number; unit: Plot["unit"]; created_at: number };
type MeasurementRow = { id: string; plot_id: string; at: number; crop_id: string; temp: number; ph: number; tds: number; moist: number; litres: number; times: number; tds_unsure: number };

async function migrate(db: SQLite.SQLiteDatabase) {
  await db.execAsync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  const at = (await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version"))?.user_version ?? 0;
  for (let v = at; v < MIGRATIONS.length; v++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[v]);
      await db.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}

let opening: Promise<Store> | null = null;

/** One database, opened once: two migrations at the same time would undo each other. */
export function openStore(): Promise<Store> {
  opening ??= open().catch((e) => {
    opening = null;
    throw e;
  });
  return opening;
}

async function open(): Promise<Store> {
  const db = await SQLite.openDatabaseAsync("soilplus.db");
  await migrate(db);
  return {
    async plots() {
      const rows = await db.getAllAsync<PlotRow>("SELECT * FROM plots ORDER BY created_at");
      return rows.map((r) => ({ id: r.id, name: r.name, cropId: r.crop_id, area: r.area, unit: r.unit, createdAt: r.created_at }));
    },
    async savePlot(p) {
      // An upsert, not REPLACE: replacing deletes the row first and would take the history with it
      await db.runAsync(
        `INSERT INTO plots (id, name, crop_id, area, unit, created_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET name = excluded.name, crop_id = excluded.crop_id, area = excluded.area, unit = excluded.unit`,
        p.id, p.name, p.cropId, p.area, p.unit, p.createdAt,
      );
    },
    async deletePlot(id) {
      await db.runAsync("DELETE FROM plots WHERE id = ?", id);
    },
    async measurements(plotId) {
      const rows = await db.getAllAsync<MeasurementRow>("SELECT * FROM measurements WHERE plot_id = ? ORDER BY at DESC", plotId);
      return rows.map((r): Measurement => ({ id: r.id, plotId: r.plot_id, at: r.at, cropId: r.crop_id, reading: { temp: r.temp, ph: r.ph, tds: r.tds, moist: r.moist, ...(r.tds_unsure && { tdsUnsure: true as const }) }, litres: r.litres, times: r.times }));
    },
    async addMeasurement(m) {
      await db.runAsync(
        "INSERT INTO measurements (id, plot_id, at, crop_id, temp, ph, tds, moist, litres, times, tds_unsure) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        m.id, m.plotId, m.at, m.cropId, m.reading.temp, m.reading.ph, m.reading.tds, m.reading.moist, m.litres, m.times, m.reading.tdsUnsure ? 1 : 0,
      );
    },
    async deleteMeasurement(id) {
      await db.runAsync("DELETE FROM measurements WHERE id = ?", id);
    },
    async setting(key) {
      return (await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = ?", key))?.value ?? null;
    },
    async saveSetting(key, value) {
      await db.runAsync("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value", key, value);
    },
  };
}
