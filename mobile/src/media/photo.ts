import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as Picker from "expo-image-picker";
import { Platform } from "react-native";

/** Enough to see spots on a leaf, small enough for field internet: about 300 KB instead of 5 MB. */
const SIDE = 1280;

export type Photo = { uri: string; jpegBase64: string };
export type Picked = { ok: true; photo: Photo } | { ok: false; reason: "cancelled" | "denied" | "failed" };

/** Drawn anew and smaller, which also leaves the place where it was taken behind. */
async function shrink(uri: string): Promise<Photo> {
  const drawn = await ImageManipulator.manipulate(uri, { maxWidth: SIDE, maxHeight: SIDE }).renderAsync();
  const saved = await drawn.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!saved.base64) throw new Error("the phone gave no picture back");
  return { uri: saved.uri, jpegBase64: saved.base64.replace(/^data:[^,]+,/, "") };
}

export async function pickPhoto(from: "camera" | "gallery"): Promise<Picked> {
  try {
    if (from === "camera" && !(await Picker.requestCameraPermissionsAsync()).granted) return { ok: false, reason: "denied" };
    const options: Picker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1 };
    const result = await (from === "camera" ? Picker.launchCameraAsync(options) : Picker.launchImageLibraryAsync(options));
    if (result.canceled || !result.assets[0]) return { ok: false, reason: "cancelled" };
    return { ok: true, photo: await shrink(result.assets[0].uri) };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

/**
 * While the camera is open, Android may close the app to free memory, on cheap phones often.
 * The picture then waits here for the next start.
 */
export async function photoLeftBehind(): Promise<Photo | null> {
  if (Platform.OS !== "android") return null;
  try {
    const result = await Picker.getPendingResultAsync();
    return result && "assets" in result && result.assets?.[0] ? await shrink(result.assets[0].uri) : null;
  } catch {
    return null;
  }
}

let waiting: Photo | null = null;
/** Hands a photo over to the photo screen, once. */
export const leaveForScreen = (photo: Photo) => void (waiting = photo);
export const takeLeft = () => {
  const photo = waiting;
  waiting = null;
  return photo;
};
