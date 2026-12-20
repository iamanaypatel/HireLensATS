import { staticFile } from "remotion";

export const VIDEO_WIDTH = 1920;
export const VIDEO_HEIGHT = 1080;
export const VIDEO_FPS = 30;
export const VIDEO_DURATION_FRAMES = 1200; // 40.0 seconds @ 30fps

// Exact scene boundaries (beat-locked to 120 BPM = 15 frames/beat)
export const SCENES = {
  hook: { start: 0, duration: 150 },         // 00:00 – 00:05
  brand: { start: 150, duration: 180 },      // 00:05 – 00:11
  guestScan: { start: 330, duration: 210 },  // 00:11 – 00:18
  bulk: { start: 540, duration: 240 },       // 00:18 – 00:26
  blindStudio: { start: 780, duration: 210 },// 00:26 – 00:33
  outro: { start: 990, duration: 210 },      // 00:33 – 00:40
} as const;

export const COLORS = {
  // Dark obsidian surface palette
  darkBg: "#0B0D12",
  darkSurface: "#12151C",
  darkSurfaceElevated: "#181C26",
  darkBorder: "rgba(255, 255, 255, 0.10)",
  darkBorderStrong: "rgba(255, 255, 255, 0.18)",
  darkText: "#F8FAFC",
  darkMuted: "#94A3B8",

  // Crisp editorial light surface palette
  lightBg: "#F8FAFC",
  lightSurface: "#FFFFFF",
  lightMutedSurface: "#F1F5F9",
  lightBorder: "#E2E8F0",
  lightBorderStrong: "#CBD5E1",
  lightText: "#0F172A",
  lightMuted: "#475569",

  // Brand & semantic ATS score accents
  indigo: "#3730A3",
  indigoBright: "#6366F1",
  indigoSoft: "#818CF8",
  emerald: "#10B981",
  emeraldBright: "#34D399",
  emeraldTint: "rgba(16, 185, 129, 0.14)",
  amber: "#F59E0B",
  amberTint: "rgba(245, 158, 11, 0.14)",
  rose: "#F43F5E",
  roseTint: "rgba(244, 63, 94, 0.14)",
} as const;

export const FONTS = {
  display: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
  sans: '"Inter", system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
} as const;

export const FONT_FACE_CSS = `
@font-face {
  font-family: "Inter";
  src: url("${staticFile("fonts/Inter-Variable.woff2")}") format("woff2");
  font-weight: 100 900;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: "Plus Jakarta Sans";
  src: url("${staticFile("fonts/PlusJakartaSans-Variable.woff2")}") format("woff2");
  font-weight: 200 800;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: "JetBrains Mono";
  src: url("${staticFile("fonts/JetBrainsMono-Variable.woff2")}") format("woff2");
  font-weight: 100 800;
  font-style: normal;
  font-display: block;
}
* {
  box-sizing: border-box;
}
`;

// Purposeful, crisp spring configs (no cheesy overshoot)
export const SPRINGS = {
  crisp: { damping: 20, stiffness: 170, mass: 0.9 },
  smooth: { damping: 26, stiffness: 120, mass: 1.0 },
  snap: { damping: 18, stiffness: 220, mass: 0.75 },
} as const;
