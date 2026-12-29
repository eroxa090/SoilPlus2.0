// @ts-expect-error Node (22.13 and later) brings its own SQLite; its types would leak into the app
import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Measurement, Plot } from "@/domain/model";
import type { Store } from "@/data/store";

/** The app's own SQL on a real SQLite; only the phone's wrapper around it is replaced. */
let db: InstanceType<typeof DatabaseSync>;
vi.mock("expo-sqlite", () => ({
  openDatabaseAsync: async () => ({
    execAsync: async (sql: string) => db.exec(sql),
    runAsync: async (sql: string, ...args: (string | number)[]) => db.prepare(sql).run(...args),
    getAllAsync: async (sql: string, ...args: string[]) => db.prepare(sql).all(...args),
    getFirstAsync: async (sql: string, ...args: string[]) => db.prepare(sql).get(...args) ?? null,
    withTransactionAsync: async (work: () => Promise<void>) => {
      db.exec("BEGIN");
      try {
        await work();
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  }),
}));

const launch = async (): Promise<Store> => {
  vi.resetModules();
  return (await import("@/data/open-store")).openStore();
};
const plot: Plot = { id: "p1", name: "Огород", cropId: "tomato", area: 6, unit: "sot", createdAt: 1 };
const m = (id: string, at: number, more: Partial<Measurement> = {}): Measurement => ({ id, plotId: "p1", at, cropId: "tomato", reading: { temp: 18, ph: 6.6, tds: 430, moist: 42 }, litres: 19200, times: 2, ...more });

beforeEach(() => void (db = new DatabaseSync(":memory:", { enableForeignKeyConstraints: false })));

describe("SQLite store", () => {
  it("returns what it was given, newest first, also after a restart", async () => {
    const s = await launch();
    await s.savePlot(plot);
    const doubted = m("b", 20, { reading: { temp: 0, ph: 6.6, tds: 2247, moist: 42, tdsUnsure: true } });
    await s.addMeasurement(m("a", 10));
    await s.addMeasurement(doubted);
    await s.saveSetting("k", "1");
    await s.saveSetting("k", "2");
    const again = await launch();
    expect(await again.plots()).toEqual([plot]);
    expect(await again.measurements("p1")).toEqual([doubted, m("a", 10)]);
    expect(await again.setting("k")).toBe("2");
  });
  it("editing a plot keeps its history; deleting it takes the history along", async () => {
    const s = await launch();
    await s.savePlot(plot);
    await s.addMeasurement(m("a", 10));
    await s.addMeasurement(m("b", 20));
    await s.savePlot({ ...plot, name: "Сад", area: 7 });
    expect(await s.measurements("p1")).toHaveLength(2);
    await s.deleteMeasurement("a");
    expect((await s.measurements("p1")).map((x) => x.id)).toEqual(["b"]);
    await s.deletePlot("p1");
    expect(db.prepare("SELECT count(*) AS n FROM measurements").get()).toEqual({ n: 0 });
  });
  it("brings a database of the first version up to date without losing records", async () => {
    const s = await launch();
    await s.savePlot(plot);
    await s.addMeasurement(m("a", 10));
    db.exec("ALTER TABLE measurements DROP COLUMN times; ALTER TABLE measurements DROP COLUMN tds_unsure; PRAGMA user_version = 1");
    expect(await (await launch()).measurements("p1")).toEqual([m("a", 10, { times: 0 })]);
  });
});
