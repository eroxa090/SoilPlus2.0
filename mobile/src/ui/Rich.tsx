import { View } from "react-native";
import { richLines } from "@/domain/rich-text";
import { Text } from "./kit";
import { font, gap } from "./theme";

/** An answer from the model: its bold and lists as such, not as asterisks. */
export const Rich = ({ children }: { children: string }) => (
  <View style={{ gap: gap.s }}>
    {richLines(children).map((line, i) => (
      <View key={i} style={{ flexDirection: "row" }}>
        {line.mark && <Text style={{ width: gap.xl }}>{line.mark}</Text>}
        <Text selectable style={{ flex: 1 }}>
          {line.parts.map((p, j) => (p.bold ? <Text key={j} style={{ fontFamily: font.bold }}>{p.text}</Text> : p.text))}
        </Text>
      </View>
    ))}
  </View>
);
