import type { SoilReading } from "@core/soil-reading";

/**
 * How the app reaches a board. Wi-Fi is the only way today; a Bluetooth board
 * would be another SoilLink, and nothing above this file would change.
 */
export interface SoilLink {
  /**
   * Looks for a board for as long as it makes sense for this kind of link.
   * Resolves with its address, or null when there is none in reach. The caller
   * opens the address at once, so a link may hand over the connection it found it with.
   */
  find(options: { lastAddress: string | null; signal: AbortSignal; onProgress(share: number): void }): Promise<string | null>;
  /** Opens a stream of raw readings. Returns the function that closes it. Never calls back before returning. */
  open(address: string, on: { reading(r: SoilReading): void; closed(): void }): () => void;
}
