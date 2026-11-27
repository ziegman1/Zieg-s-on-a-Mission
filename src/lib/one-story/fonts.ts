import { Cinzel, Cormorant_Garamond, Inter, Source_Serif_4 } from "next/font/google";

/** Scoped ONE STORY fonts — CSS variables applied only under `.one-story-root`. */
export const osCinzel = Cinzel({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-os-cinzel",
  display: "swap",
});

export const osCormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-os-cormorant",
  display: "swap",
});

export const osSourceSerif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "600"],
  style: ["normal", "italic"],
  variable: "--font-os-source-serif",
  display: "swap",
});

export const osInter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-os-inter",
  display: "swap",
});

export const oneStoryFontVariables = [
  osCinzel.variable,
  osCormorant.variable,
  osSourceSerif.variable,
  osInter.variable,
].join(" ");
