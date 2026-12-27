/**
 * A stand-in for the ESP32 board: same greeting, same frames, port 8181.
 *   node tools/board-sim.mjs            soil that needs water
 *   node tools/board-sim.mjs wet|air|salty|old|oldnotemp|notemp|nomoist|dead
 * SLOW=1 behaves like a board with its temperature sensor attached: eight seconds to
 * accept a connection, then about one frame a second.
 * `old` sends mirrored pH and no `fw`, as boards flashed before firmware 2 do; without the temperature sensor they also inflate the salt (`oldnotemp`).
 * `nomoist` is a moisture sensor without power: it reports a flood.
 */
import { WebSocketServer } from "ws";

const SCENES = {
  dry: { temp: 17.8, ph: 6.6, tds: 430, moist: 42, fw: 2 },
  wet: { temp: 16.2, ph: 6.7, tds: 380, moist: 72, fw: 2 },
  air: { temp: 21.5, ph: 7.1, tds: 280, moist: 0, fw: 2 },
  salty: { temp: 19.1, ph: 8.1, tds: 4200, moist: 38, fw: 2 },
  old: { temp: 17.8, ph: 7.4, tds: 430, moist: 42 },
  oldnotemp: { temp: 0, ph: 7.4, tds: 2247, moist: 42 },
  nomoist: { temp: 17.8, ph: 6.6, tds: 430, moist: 100, fw: 2 },
  dead: { temp: 0, ph: 14, tds: 0, moist: 100, fw: 2 },
  notemp: { temp: 0, ph: 6.6, tds: 430, moist: 42, fw: 2 },
};
const name = process.argv[2] ?? "dry";
const scene = SCENES[name];
if (!scene) {
  console.error(`Unknown scene "${name}". Try: ${Object.keys(SCENES).join(", ")}`);
  process.exit(1);
}
const slow = process.env.SLOW === "1";
const port = Number(process.env.PORT ?? 8181);
const wss = new WebSocketServer({ port, verifyClient: (_, accept) => setTimeout(accept, slow ? 8000 : 0, true) });
const noise = (x, by) => x + (Math.random() - 0.5) * by;

wss.on("connection", (ws) => ws.send('{"hello":"SoilPlus online"}'));
setInterval(() => {
  const frame = JSON.stringify({ ...scene, ...(name !== "dead" && { ph: +noise(scene.ph, 0.3).toFixed(2), tds: Math.round(noise(scene.tds, 30)) }), moist: Math.min(100, Math.max(0, Math.round(scene.moist % 100 && noise(scene.moist, 3)) || scene.moist)) });
  for (const ws of wss.clients) ws.send(frame);
}, slow ? 900 : 200);
wss.on("listening", () => console.log(`Board "${name}" on port ${port}`));
wss.on("error", (e) => {
  console.error(e.message);
  process.exit(1);
});
