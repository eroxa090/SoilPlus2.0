import Svg, { Path } from "react-native-svg";

/** One hand, one line weight. The first three are the tabs: a drop, a bed of sprouts, a word about one. */
const PATHS = {
  drop: "M12 3.2c3.4 4 5.8 7 5.8 10.3a5.8 5.8 0 0 1-11.6 0C6.2 10.2 8.6 7.2 12 3.2Z",
  bed: "M2.5 20h19M7 20v-7.5M7 14c0-2.4-1.4-3.7-3.8-3.7C3.2 12.7 4.6 14 7 14ZM7 12.5c0-2.4 1.3-3.7 3.6-3.7 0 2.4-1.3 3.7-3.6 3.7ZM17 20v-7.5M17 14c0-2.4-1.4-3.7-3.8-3.7 0 2.4 1.4 3.7 3.8 3.7ZM17 12.5c0-2.4 1.3-3.7 3.6-3.7 0 2.4-1.3 3.7-3.6 3.7Z",
  advice: "M4 4h16v12.5h-7.5L8 20.5v-4H4ZM12 13.5V10M12 10.2c0-1.9-1.2-2.9-3.3-2.9 0 1.9 1.2 2.9 3.3 2.9ZM12 10.2c0-1.9 1.2-2.9 3.3-2.9 0 1.9-1.2 2.9-3.3 2.9Z",
  camera: "M3 7.5h4.2L9 4.5h6l1.8 3H21v12H3ZM12 17a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6Z",
  check: "M5 12.5 10 17.5 19 7",
  next: "m9 5 7 7-7 7",
  up: "M12 20V5M5.5 11.5 12 5l6.5 6.5",
  down: "M12 4v15M5.5 12.5 12 19l6.5-6.5",
  warning: "M12 4 21.5 20h-19ZM12 10v4.5M12 17v.2",
  // the yurt's crown, as on the app's icon
  shanyrak: "M12 2.8a9.2 9.2 0 1 0 0 18.4 9.2 9.2 0 0 0 0-18.4ZM8.8 3.6v16.8M12 3v18M15.2 3.6v16.8M3.6 8.8h16.8M3 12h18M3.6 15.2h16.8",
} as const;

export type IconName = keyof typeof PATHS;

/** Always next to words or on a labelled button, so a screen reader skips it. */
export const Icon = ({ name, color, size = 24, weight = 2 }: { name: IconName; color: string; size?: number; weight?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false} aria-hidden>
    <Path d={PATHS[name]} fill="none" stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
