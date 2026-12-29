import { Linking } from "react-native";
import { isIphone } from "../../modules/soil-net";
import { useT } from "@/i18n/use-t";
import { Button, Notice, Text } from "./kit";

/** The board was not found: what to check, on this phone. Buttons go inside. */
export function NotFound({ children }: { children: React.ReactNode }) {
  const { t } = useT();
  const checks = isIphone ? [...t.device.checks, t.device.checkIphone] : t.device.checks;
  return (
    <Notice title={t.device.notFoundTitle}>
      {checks.map((c, i) => <Text key={c}>{i + 1}. {c}</Text>)}
      {children}
      {isIphone && <Button kind="quiet" label={t.device.openSettings} onPress={() => void Linking.openSettings()} />}
    </Notice>
  );
}
