import { View } from "react-native";
import { useT } from "@/i18n/use-t";
import { Text } from "./kit";
import { color, font } from "./theme";

/** One figure on its own scale with the crop's band marked: is the needle inside? */
export function ReadingRow({ label, value, unit = "", digits, band }: { label: string; value: number | null; unit?: string; digits: number; band: [number, number] }) {
  const { t, num } = useT();
  const [lo, hi] = band;
  const pad = (hi - lo) * 0.6;
  const min = lo === 0 ? 0 : lo - pad;
  const share = (n: number) => Math.min(1, Math.max(0, (n - min) / (hi + pad - min)));
  const pct = (n: number) => `${share(n) * 100}%` as const;
  const inside = value !== null && value >= lo && value <= hi;
  const norm = lo === 0 ? `${t.reading.norm} ${t.reading.upTo} ${num(hi)}` : `${t.reading.norm} ${num(lo, 1)}–${num(hi, 1)}`;
  const shown = value === null ? "—" : num(value, digits, digits > 0);
  return (
    <View accessible accessibilityLabel={`${label}: ${value === null ? t.reading.noTemp : `${shown} ${unit}`}, ${norm} ${unit}`} style={{ gap: 5 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
        <Text kind="strong" style={{ flexShrink: 1 }}>{label}</Text>
        <Text style={{ fontFamily: font.black, fontSize: 26, lineHeight: 30, fontVariant: ["tabular-nums", "lining-nums"], color: value === null || inside ? color.ink : color.ember }}>
          {shown}
          {value !== null && unit ? <Text kind="soft"> {unit}</Text> : null}
        </Text>
      </View>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: color.track }}>
        <View style={{ position: "absolute", top: 0, bottom: 0, left: pct(lo), right: `${(1 - share(hi)) * 100}%`, borderRadius: 5, backgroundColor: color.leafBand }} />
        {value !== null && <View style={{ position: "absolute", top: -4, bottom: -4, left: pct(value), width: 5, marginLeft: -2.5, borderRadius: 3, backgroundColor: inside ? color.ink : color.ember }} />}
      </View>
      <Text kind="soft">{value === null ? t.reading.noTemp : `${norm}${unit ? ` ${unit}` : ""}`}</Text>
    </View>
  );
}
