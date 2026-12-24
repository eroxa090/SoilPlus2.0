import { CROPS as ALL, getCrop, type Crop } from "@core/crops";

/**
 * Tulip and saxaul stay on the site: their salinity limits are estimates
 * without a source, and nobody waters a field by them.
 */
export const CROPS: Crop[] = ALL.filter((c) => c.id !== "tulipa" && c.id !== "saxaul");
export { getCrop, type Crop };
