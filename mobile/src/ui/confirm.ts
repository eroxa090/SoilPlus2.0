import { Alert, Platform } from "react-native";

export function confirm(message: string, yes: string, no: string, onYes: () => void) {
  if (Platform.OS === "web") {
    if (window.confirm(message)) onYes();
    return;
  }
  Alert.alert("", message, [
    { text: no, style: "cancel" },
    { text: yes, style: "destructive", onPress: onYes },
  ]);
}
