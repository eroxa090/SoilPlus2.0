import { ActivityIndicator, Pressable, StyleSheet, Text as RNText, TextInput, View, type TextInputProps, type TextProps, type ViewProps } from "react-native";
import { color, font, gap, radius, TOUCH } from "./theme";

type Kind = "body" | "soft" | "strong" | "title" | "head";

export function Text({ kind = "body", dark = false, style, ...rest }: TextProps & { kind?: Kind; dark?: boolean }) {
  const tone = kind === "soft" ? (dark ? color.milkSoft : color.inkSoft) : dark ? color.milk : color.ink;
  return <RNText accessibilityRole={kind === "title" || kind === "head" ? "header" : undefined} {...rest} style={[styles[kind], { color: tone }, style]} />;
}

type ButtonKind = "primary" | "onDark" | "quiet" | "danger";
const BUTTON: Record<ButtonKind, { bg: string; fg: string; border?: string }> = {
  primary: { bg: color.ink, fg: color.milk },
  onDark: { bg: color.felt, fg: color.ink },
  quiet: { bg: "transparent", fg: color.ink, border: color.inkSoft },
  danger: { bg: "transparent", fg: color.ember, border: color.ember },
};

export function Button({ label, onPress, kind = "primary", disabled = false, busy = false }: { label: string; onPress(): void; kind?: ButtonKind; disabled?: boolean; busy?: boolean }) {
  const c = BUTTON[kind];
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: c.bg, borderColor: c.border ?? c.bg, opacity: off ? 0.45 : pressed ? 0.8 : 1 }]}
    >
      {busy && <ActivityIndicator color={c.fg} />}
      <RNText style={[styles.buttonLabel, { color: c.fg }]}>{label}</RNText>
    </Pressable>
  );
}

export const Sheet = ({ dark = false, style, ...rest }: ViewProps & { dark?: boolean }) => (
  <View {...rest} style={[styles.sheet, { backgroundColor: dark ? color.ink : color.sheet }, style]} />
);

export function Field({ label, error, ...input }: TextInputProps & { label: string; error?: string | null }) {
  return (
    <View style={{ gap: 6 }}>
      <Text kind="strong">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={color.inkSoft}
        {...input}
        style={[styles.input, error ? { borderColor: color.ember } : null, input.style]}
      />
      {error ? <Text accessibilityLiveRegion="polite" style={{ color: color.ember }}>{error}</Text> : null}
    </View>
  );
}

/** One choice of a few, all in sight. */
export function Choice<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange(v: T): void }) {
  return (
    <View accessibilityRole="radiogroup" style={styles.choices}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(o.value)}
            style={[styles.choice, { backgroundColor: on ? color.ink : color.track }]}
          >
            <RNText style={[styles.buttonLabel, { color: on ? color.milk : color.ink }]}>{o.label}</RNText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { fontFamily: font.text, fontSize: 18, lineHeight: 25, fontVariant: ["lining-nums"] },
  soft: { fontFamily: font.text, fontSize: 17, lineHeight: 23, fontVariant: ["lining-nums"] },
  strong: { fontFamily: font.bold, fontSize: 18, lineHeight: 24, fontVariant: ["lining-nums"] },
  title: { fontFamily: font.black, fontSize: 24, lineHeight: 28, fontVariant: ["lining-nums"] },
  head: { fontFamily: font.black, fontSize: 34, lineHeight: 37, letterSpacing: -0.4, fontVariant: ["lining-nums"] },
  button: { minHeight: TOUCH, borderRadius: radius, borderWidth: 1.5, paddingHorizontal: gap.l, paddingVertical: 10, flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center" },
  buttonLabel: { fontFamily: font.bold, fontSize: 18, lineHeight: 23, textAlign: "center" },
  sheet: { borderRadius: radius, padding: gap.l, gap: gap.m },
  input: { minHeight: TOUCH, borderWidth: 1.5, borderColor: color.inkSoft, borderRadius: radius, paddingHorizontal: gap.m, paddingVertical: 10, backgroundColor: color.sheet, color: color.ink, fontFamily: font.text, fontSize: 19, fontVariant: ["lining-nums"] },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: gap.s },
  choice: { minHeight: TOUCH, borderRadius: radius, paddingHorizontal: gap.m, justifyContent: "center" },
});
