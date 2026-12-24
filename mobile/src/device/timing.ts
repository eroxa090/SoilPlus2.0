/**
 * How patient to be with the board. With the temperature sensor attached every
 * pass of its main loop takes most of a second, and it reads our greeting one
 * header line per pass, so the first frame can take around ten seconds. After
 * that a frame comes about once a second (five times a second without the sensor).
 * Worked out from the firmware and its libraries, not yet timed on a real board.
 */
export const FIRST_FRAME_MS = 15_000;
/** Silence after which a board that was talking counts as gone. */
export const SILENCE_MS = 4000;
/** Readings older than this no longer shape the figure on screen. */
export const SMOOTH_MS = 5000;
