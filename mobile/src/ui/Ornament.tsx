import Svg, { Path } from "react-native-svg";
import { color } from "./theme";

export const ORNAMENT = 16;
const TILES = 40;
const row = (tile: (x: number) => string) => Array.from({ length: TILES }, (_, i) => tile(i * 64)).join("");

/** The border of a syrmak, the quilted felt rug: teeth along both edges and a chain of diamonds. Same drawing as on the site. */
const FELT =
  `M0 0h${TILES * 64}v2.5H0ZM0 29.5h${TILES * 64}V32H0Z` +
  row((x) => [0, 16, 32, 48].map((d) => `M${x + d} 2.5l8 6.5 8-6.5ZM${x + d + 8} 29.5l8-6.5 8 6.5Z`).join("") + `M${x + 32} 12l3 4-3 4-3-4ZM${x} 12l3 4-3 4-3-4Z`);
const HOLLOW = row((x) => `M${x + 48} 10l7 6-7 6-7-6Z`);
const SOLID = row((x) => `M${x + 16} 9.5l7.5 6.5-7.5 6.5L${x + 8.5} 16ZM${x + 16} 13l-3.5 3 3.5 3 3.5-3ZM${x + 48} 13.5l3 2.5-3 2.5-3-2.5Z`);

export const Ornament = ({ dark = false }: { dark?: boolean }) => {
  const felt = dark ? color.felt : color.ink;
  return (
    <Svg width="100%" height={ORNAMENT} viewBox={`0 0 ${TILES * 64} 32`} preserveAspectRatio="xMinYMid slice" accessible={false} aria-hidden>
      <Path d={FELT} fill={felt} />
      <Path d={HOLLOW} fill="none" stroke={felt} strokeWidth={1.8} />
      <Path d={SOLID} fill={color.ember} fillRule="evenodd" />
    </Svg>
  );
};
