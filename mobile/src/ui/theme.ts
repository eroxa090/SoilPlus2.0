/** The site's palette: undyed wool, wet earth, the probe's green body and ember lid. Read in full sun. */
export const color = {
  paper: "#EAE7DF",
  sheet: "#FBFAF7",
  edge: "#BFB6A6",
  track: "#DED8CE",
  trackEdge: "#8C8073",
  ink: "#1D140C",
  inkSoft: "#5E5247",
  milk: "#FBF4E6",
  milkSoft: "#E6DAC5",
  felt: "#EFE2C8",
  leaf: "#3F6326",
  leafBand: "#527A32",
  /** Fills and drawings only. On a light ground it is too pale for text: that is `emberText`. */
  ember: "#BF4314",
  emberText: "#85300F",
  emberOnDark: "#FF8A5C",
  amberText: "#8A5E12",
  amberSoft: "#F3E3BF",
} as const;

export const font = { text: "AlegreyaSans_500Medium", bold: "AlegreyaSans_700Bold", black: "AlegreyaSans_800ExtraBold" } as const;

export const gap = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
export const radius = 6;
/** Thumbs in work gloves. */
export const TOUCH = 52;
