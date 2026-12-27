import { View } from "react-native";
import { useT } from "@/i18n/use-t";
import { Icon } from "./Icon";
import { Text } from "./kit";
import { color, font, gap } from "./theme";

type Props = {
  label: string;
  /** Null when the board could not measure it; `missing` says why. */
  value: number | null;
  missing?: string;
  unit?: string;
  digits: number;
  /** Ends of the gauge. Fixed for each kind of reading, so the same place always means the same figure. */
  scale: [number, number];
  /** What the crop likes. Without a crop there is only the figure. */
  band?: [number, number];
  note?: string;
};

const NEEDLE = 10;

export function ReadingRow({ label, value, missing = "", unit = "", digits, scale: [min, max], band, note }: Props) {
  const { t, num } = useT();
  const share = (n: number) => Math.min(1, Math.max(0, (n - min) / (max - min)));
  const pct = (n: number) => `${n * 100}%` as const;
  const state = value === null || !band ? null : value < band[0] ? "low" : value > band[1] ? "high" : "ok";
  const off = state === "low" || state === "high";
  const units = unit ? ` ${unit}` : "";
  const norm = band ? `${t.reading.norm} ${band[0] === min ? `${t.reading.upTo} ${num(band[1])}` : `${num(band[0], 1)}–${num(band[1], 1)}`}${units}` : "";
  const shown = value === null ? "—" : num(value, digits, digits > 0);
  const spoken = [`${label}: ${value === null ? missing : shown + units}`, state && t.reading[state], norm, note].filter(Boolean).join(", ");
  return (
    <View accessible accessibilityLabel={spoken} style={{ gap: gap.xs }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: gap.m }}>
        <Text kind="strong" style={{ flexShrink: 1 }}>{label}</Text>
        <Text style={{ fontFamily: font.black, fontSize: 24, lineHeight: 28, fontVariant: ["tabular-nums", "lining-nums"], color: off ? color.emberText : color.ink }}>
          {shown}
          {value !== null && unit ? <Text kind="soft">{units}</Text> : null}
        </Text>
      </View>
      {value !== null && (
        <View style={{ height: 20, justifyContent: "center" }}>
          <View style={{ height: 12, borderRadius: 6, borderWidth: 1, borderColor: color.trackEdge, backgroundColor: color.track, overflow: "hidden" }}>
            {band && <View style={{ position: "absolute", top: 0, bottom: 0, left: pct(share(band[0])), right: pct(1 - share(band[1])), backgroundColor: color.leafBand }} />}
          </View>
          <View style={{ position: "absolute", top: 0, bottom: 0, left: pct(share(value)), width: NEEDLE, marginLeft: -NEEDLE * share(value), borderRadius: 4, borderWidth: 2, borderColor: color.sheet, backgroundColor: color.ink }} />
        </View>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: gap.m }}>
        <Text kind="soft">{value === null ? missing : norm}</Text>
        {state && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: gap.xs }}>
            <Icon name={state === "ok" ? "check" : state === "low" ? "down" : "up"} size={18} weight={3} color={off ? color.emberText : color.leaf} />
            <Text kind="strong" style={{ color: off ? color.emberText : color.leaf }}>{t.reading[state]}</Text>
          </View>
        )}
      </View>
      {note && <Text kind="soft">{note}</Text>}
    </View>
  );
}
