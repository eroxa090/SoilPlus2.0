export type Diagnosis = {
  kind: "notPlant" | "healthy" | "sick";
  plant: string;
  /** What is wrong, in a word or two. */
  name: string;
  latin: string;
  /** The model itself doubts it: treat the answer as a guess. */
  unsure: boolean;
  urgency: "watch" | "act_soon" | "act_now";
  symptoms: string[];
  causes: string[];
  treatment: string[];
  prevention: string[];
  notes: string;
};

const SURE_FROM = 60;

const text = (v: unknown) => (typeof v === "string" ? v.replace(/\*\*/g, "").trim() : "");
const list = (v: unknown) => (Array.isArray(v) ? v.map(text).filter(Boolean) : []);

/** The server's answer, or null when there is nothing in it to tell the farmer. Also reads back what the phone kept. */
export function readDiagnosis(v: unknown): Diagnosis | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const kept = o.kind === "notPlant" || o.kind === "healthy" || o.kind === "sick" ? o.kind : null;
  const kind = kept ?? (o.isPlant === false ? "notPlant" : o.severity === "none" ? "healthy" : "sick");
  const name = text(kept ? o.name : o.disease);
  const treatment = list(o.treatment);
  if (kind === "sick" && (!name || treatment.length === 0)) return null;
  return {
    kind,
    plant: text(kept ? o.plant : o.plantSpecies),
    name,
    latin: text(o.latin),
    unsure: kept ? o.unsure === true : !(typeof o.confidence === "number" && o.confidence >= SURE_FROM),
    urgency: o.urgency === "act_now" || o.urgency === "act_soon" ? o.urgency : "watch",
    symptoms: list(o.symptoms),
    causes: list(o.causes),
    treatment,
    prevention: list(o.prevention),
    notes: text(o.notes),
  };
}

export type KeptDiagnosis = { at: number; diagnosis: Diagnosis };

export function readKept(json: string | null): KeptDiagnosis | null {
  try {
    const o = JSON.parse(json ?? "null") as { at?: unknown; diagnosis?: unknown } | null;
    const diagnosis = readDiagnosis(o?.diagnosis);
    return diagnosis && typeof o?.at === "number" ? { at: o.at, diagnosis } : null;
  } catch {
    return null;
  }
}
