import { Image, type ImageSourcePropType, View } from "react-native";
import { Ornament } from "./Ornament";

/** A view of the aul from the site, for screens that have nothing to show yet. No text on top: it would not be read in the sun. */
export const Photo = ({ source }: { source: ImageSourcePropType }) => (
  <View accessible={false} aria-hidden>
    <Image source={source} resizeMode="cover" style={{ width: "100%", height: 160 }} />
    <Ornament />
  </View>
);
