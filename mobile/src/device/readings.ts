import { forAdvice, type SoilReading } from "@core/soil-reading";
import { trouble } from "@/domain/advice";
import { correctPh, type PhCorrection } from "@/domain/ph-correction";
import type { DeviceState } from "./controller";

/** What the screens see: the board's state with the phone's own pH correction on top. */
export const withCorrection = (state: DeviceState, c: PhCorrection | null): DeviceState =>
  state.status === "live" && state.reading ? { ...state, reading: { ...state.reading, ph: correctPh(state.reading.ph, c) } } : state;

/** The reading if it is live and really from soil. The agronomist counts litres from whatever it is given. */
export const conclusive = (state: DeviceState): SoilReading | null =>
  state.status === "live" && state.reading && !trouble(state.reading) ? forAdvice(state.reading) : null;
