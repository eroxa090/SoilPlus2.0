import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text as RNText, TextInput, View, type TextInputProps, type TextProps, type ViewProps } from "react-native";
import { Icon, type IconName } from "./Icon";
import { Ornament, ORNAMENT } from "./Ornament";
import { color, font, gap, radius, TOUCH } from "./theme";

type Kind = "body" | "soft" | "strong" | "title" | "head";

export function Text({ kind = "body", dark = false, style, ...rest }: TextProps & { kind?: Kind; dark?: boolean }) {
  const tone = kind === "soft" ? (dark ? color.milkSoft : color.inkSoft) : dark ? color.milk : color.ink;
  return <RNText accessibilityRole={kind === "title" || kind === "head" ? "header" : undefined} {...rest} style={[styles[kind], { color: tone }, style]} />;
}

/** Everything that can be pressed gives way under the thumb. */
export const press = ({ pressed }: { pressed: boolean }) => (pressed ? { opacity: 0.75, transform: [{ scale: 0.98 }] } : null);

type ButtonKind = "primary" | "onDark" | "quiet" | "danger" | "done";
const BUTTON: Record<ButtonKind, { bg: string; fg: string; border?: string }> = {
  primary: { bg: color.ink, fg: color.milk },
  onDark: { bg: color.felt, fg: color.ink },
  quiet: { bg: "transparent", fg: color.ink, border: color.inkSoft },
  danger: { bg: "transparent", fg: color.emberText, border: color.emberText },
  /** The thing has just been done: not a faded button but a sign. */
  done: { bg: color.leaf, fg: color.milk },
};

export function Button({ label, icon, onPress, kind = "primary", disabled = false, busy = false }: { label: string; icon?: IconName; onPress?(): void; kind?: ButtonKind; disabled?: boolean; busy?: boolean }) {
  const c = BUTTON[kind];
  const off = disabled || busy || kind === "done";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={(s) => [styles.button, { backgroundColor: c.bg, borderColor: c.border ?? c.bg }, disabled && { opacity: 0.45 }, press(s)]}
    >
      {busy && <ActivityIndicator color={c.fg} />}
      {icon && <Icon name={icon} color={c.fg} />}
      {kind === "done" && <Icon name="check" color={c.fg} weight={3} />}
      <RNText style={[styles.buttonLabel, { color: c.fg }]}>{label}</RNText>
    </Pressable>
  );
}

/** Dark is kept for one thing only: the answer about water. */
export function Sheet({ dark = false, ornament = false, style, children, ...rest }: ViewProps & { dark?: boolean; ornament?: boolean }) {
  return (
    <View {...rest} style={[styles.sheet, dark ? { backgroundColor: color.ink, borderColor: color.ink } : null, ornament && { paddingTop: ORNAMENT + gap.l }, style]}>
      {ornament && (
        <View style={{ position: "absolute", top: 0, left: 0, right: 0 }}>
          <Ornament dark={dark} />
        </View>
      )}
      {children}
    </View>
  );
}

/** Something is wrong or missing and the farmer has to act. Never looks like an answer. */
export const Notice = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <View style={[styles.sheet, { backgroundColor: color.amberSoft, borderColor: color.emberText, borderWidth: 2 }]}>
    <Icon name="warning" size={40} color={color.emberText} />
    <Text kind="title" accessibilityLiveRegion="polite">{title}</Text>
    {children}
  </View>
);

export const ErrorText = (props: TextProps) => <Text accessibilityLiveRegion="assertive" {...props} style={[{ fontFamily: font.bold, color: color.emberText }, props.style]} />;

export function Field({ label, hint, error, ...input }: TextInputProps & { label: string; hint?: string; error?: string | null }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: gap.xs }}>
      <Text kind="strong">{label}</Text>
      {hint && <Text kind="soft">{hint}</Text>}
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        {...input}
        onFocus={(e) => (setFocused(true), input.onFocus?.(e))}
        onBlur={(e) => (setFocused(false), input.onBlur?.(e))}
        style={[styles.input, focused && { borderColor: color.ink }, error ? { borderColor: color.emberText } : null, input.style]}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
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
            style={(s) => [styles.choice, on && { backgroundColor: color.ink, borderColor: color.ink }, press(s)]}
          >
            <RNText style={[styles.buttonLabel, { color: on ? color.milk : color.ink }]}>{o.label}</RNText>
          </Pressable>
        );
      })}
    </View>
  );
}

const lining = { fontVariant: ["lining-nums" as const] };
const styles = StyleSheet.create({
  body: { fontFamily: font.text, fontSize: 18, lineHeight: 24, ...lining },
  soft: { fontFamily: font.text, fontSize: 18, lineHeight: 24, ...lining },
  strong: { fontFamily: font.bold, fontSize: 18, lineHeight: 24, ...lining },
  title: { fontFamily: font.black, fontSize: 24, lineHeight: 28, ...lining },
  head: { fontFamily: font.black, fontSize: 34, lineHeight: 38, letterSpacing: -0.4, ...lining },
  button: { minHeight: TOUCH, borderRadius: radius, borderWidth: 1.5, paddingHorizontal: gap.l, paddingVertical: gap.s, flexDirection: "row", gap: gap.s, alignItems: "center", justifyContent: "center" },
  buttonLabel: { fontFamily: font.bold, fontSize: 18, lineHeight: 24, textAlign: "center", flexShrink: 1, ...lining },
  sheet: { borderRadius: radius, borderWidth: 1, borderColor: color.edge, backgroundColor: color.sheet, padding: gap.l, gap: gap.m, overflow: "hidden" },
  input: { minHeight: TOUCH, borderWidth: 2, borderColor: color.trackEdge, borderRadius: radius, paddingHorizontal: gap.m, paddingVertical: gap.s, backgroundColor: color.sheet, color: color.ink, fontFamily: font.text, fontSize: 18, ...lining },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: gap.s },
  choice: { minHeight: TOUCH, minWidth: 56, borderRadius: radius, borderWidth: 1.5, borderColor: color.inkSoft, backgroundColor: color.sheet, paddingHorizontal: gap.m, alignItems: "center", justifyContent: "center" },
});
