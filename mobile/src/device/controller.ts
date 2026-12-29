import { createSmoother, type SoilReading } from "@core/soil-reading";
import type { SoilLink } from "./link";
import { FIRST_FRAME_MS, SILENCE_MS, SMOOTH_MS } from "./timing";

export type DeviceState =
  | { status: "idle" }
  | { status: "searching"; progress: number }
  | { status: "notFound" }
  /** An address is chosen, but the board has not said a word yet. */
  | { status: "connecting"; address: string }
  /** `reading` stays null until enough frames have come to trust the median. */
  | { status: "live"; address: string; reading: SoilReading | null }
  /** An address typed by hand where nobody ever answered. It was not live, so nothing was lost. */
  | { status: "noAnswer"; address: string }
  /** Was live, went silent. No reading here on purpose: an old number must not pass for a live one. */
  | { status: "lost"; address: string };

const RETRY_MS = 2000;
/** The hotspot hands out a new address after a restart, so the old one is not worth more tries than this. */
const RETRIES = 1;
/** Frames before a figure is shown: a first reading alone may be a spike. */
const SETTLE_FRAMES = 4;
/** The screen does not need all five frames a second. */
const EMIT_MS = 500;

/** Finds a board, listens to it and brings the connection back. Knows nothing about React or Wi-Fi. */
export class DeviceController {
  private state: DeviceState = { status: "idle" };
  private listeners = new Set<() => void>();
  private smoother = createSmoother({ maxAgeMs: SMOOTH_MS });
  private search: AbortController | null = null;
  private closeLink: (() => void) | null = null;
  private silence: ReturnType<typeof setTimeout> | undefined;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private frames = 0;
  private emittedAt = -Infinity;
  private retries = 0;
  /** Has a board ever answered at this address? */
  private met = false;

  constructor(
    private link: SoilLink,
    private memory: { last(): string | null; remember(address: string): void },
  ) {}

  getState = () => this.state;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };

  private set(state: DeviceState) {
    this.state = state;
    this.listeners.forEach((fn) => fn());
  }

  /** Stops everything in flight. Every public action starts here, so two can never overlap. */
  private halt() {
    this.search?.abort();
    this.search = null;
    this.closeLink?.();
    this.closeLink = null;
    clearTimeout(this.silence);
    clearTimeout(this.retry);
  }

  async find() {
    this.halt();
    const search = (this.search = new AbortController());
    this.set({ status: "searching", progress: 0 });
    let address: string | null = null;
    try {
      address = await this.link.find({
        lastAddress: this.memory.last(),
        signal: search.signal,
        onProgress: (progress) => {
          if (this.search === search && !search.signal.aborted) this.set({ status: "searching", progress });
        },
      });
    } catch {
      // no network at all reads the same to the farmer: the board is not there
    }
    if (this.search !== search) return; // a newer action took over
    this.search = null;
    if (address) this.start(address, true);
    else this.set({ status: "notFound" });
  }

  /** An address given by the farmer: if nobody is there, say so instead of looking for some other board. */
  connect(address: string) {
    this.halt();
    this.start(address, false);
  }

  private start(address: string, met: boolean) {
    this.retries = 0;
    this.met = met;
    this.set({ status: "connecting", address });
    this.listen(address);
  }

  stop() {
    this.halt();
    this.set({ status: "idle" });
  }

  private listen(address: string) {
    this.frames = 0;
    this.emittedAt = -Infinity;
    this.smoother.reset(); // the probe may be in other soil by now
    const lost = () => {
      this.halt();
      if (!this.met) return this.set({ status: "noAnswer", address });
      this.set({ status: "lost", address });
      this.retry = setTimeout(() => {
        if (this.retries++ < RETRIES) this.listen(address);
        else void this.find();
      }, RETRY_MS);
    };
    const watch = (ms: number) => {
      clearTimeout(this.silence);
      this.silence = setTimeout(lost, ms);
    };
    watch(FIRST_FRAME_MS);
    this.closeLink = this.link.open(address, {
      reading: (raw) => {
        watch(SILENCE_MS);
        const reading = this.smoother.next(raw);
        if (++this.frames === 1) {
          this.retries = 0;
          this.met = true;
          this.memory.remember(address);
          this.set({ status: "live", address, reading: null });
        }
        const now = performance.now(); // not the wall clock: it jumps when the phone finds a network
        if (this.frames < SETTLE_FRAMES || now - this.emittedAt < EMIT_MS) return;
        this.emittedAt = now;
        this.set({ status: "live", address, reading });
      },
      closed: lost,
    });
  }
}
