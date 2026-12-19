export const primaryColorCount = 5;
export const lightColor = 5;
export const clayColor = 6;
export function lightCount(finish: BallFinish, steps: number) {
  switch (finish) {
    case "perfect":
      return 7;
    case "light":
      return 5;
    case "clay":
      return 0;
    default:
      return steps;
  }
}
export type BallFinish = "normal" | "light" | "clay" | "perfect";
// Five primary families and two rare playtest pieces.
export const palette: {
  name: string;
  color: string;
  dark: string;
  finish?: BallFinish;
}[] = [
  { name: "Cherry blossom", color: "#ee394e", dark: "#9c2339" },
  { name: "Clear ocean", color: "#008ce0", dark: "#134484" },
  { name: "Wild plum", color: "#a04ac2", dark: "#602f73" },
  { name: "Sunlight", color: "#ffb900", dark: "#a65b10" },
  { name: "Amazon green", color: "#7ec738", dark: "#386d30" },
  { name: "Light", color: "#fff7df", dark: "#b8aa91", finish: "light" },
  { name: "Clay", color: "#92847d", dark: "#564841", finish: "clay" },
];
