// The pool of co-op adventures Caine can conjure. All share one config-driven
// arena engine (see AdventureScene) but vary by theme, objective, timer and —
// crucially — hazard mechanic, so they play differently rather than reskinning.

export type Hazard =
  | { type: "spinner"; count: number; speed: number; length: number }
  | { type: "orbiters"; count: number; radius: number; speed: number; size: number }
  | { type: "roamers"; count: number; speed: number; size: number };

export interface AdventureConfig {
  id: string;
  title: string;
  pitch: string; // Caine's spiel in the hub
  collectibleName: string;
  emoji: string;
  count: number;
  timeLimit: number;
  arenaColor: string;
  ringColor: string;
  postA: string;
  postB: string;
  collectibleColors: string[];
  collectibleEmissive: string;
  hazard: Hazard;
  hazardColor: string;
  hazardAccent: string;
}

export const ADVENTURES: AdventureConfig[] = [
  {
    id: "gumball",
    title: "The Gumball Gauntlet",
    pitch:
      "Scoop up every last gumball before the clock runs out — and do mind the taffy spinner, it has a WICKED swing!",
    collectibleName: "gumballs",
    emoji: "🍬",
    count: 12,
    timeLimit: 60,
    arenaColor: "#f9d5e5",
    ringColor: "#d989b5",
    postA: "#e84855",
    postB: "#f5f0e6",
    collectibleColors: ["#ff5a5f", "#ffd54a", "#2ec4b6", "#8338ec", "#ff9f1c", "#5c6bc0"],
    collectibleEmissive: "#ffffff",
    hazard: { type: "spinner", count: 1, speed: 0.85, length: 6.2 },
    hazardColor: "#ff7bac",
    hazardAccent: "#e84855",
  },
  {
    id: "starlight",
    title: "Starlight Scramble",
    pitch:
      "The night sky spilled its stars across my arena! Gather them all — but weave between the wandering comets, they DO smart.",
    collectibleName: "stars",
    emoji: "⭐",
    count: 10,
    timeLimit: 55,
    arenaColor: "#20264d",
    ringColor: "#3a4a8c",
    postA: "#ffd54a",
    postB: "#6a7bd8",
    collectibleColors: ["#ffe066", "#fff3b0", "#ffd54a"],
    collectibleEmissive: "#ffd54a",
    hazard: { type: "orbiters", count: 4, radius: 5.2, speed: 0.7, size: 0.55 },
    hazardColor: "#8ecbff",
    hazardAccent: "#ffffff",
  },
  {
    id: "fungus",
    title: "Fungus Frenzy",
    pitch:
      "My mushroom patch is RIPE! Pluck every last one before time's up — but the spore-blobs bounce about with reckless abandon.",
    collectibleName: "mushrooms",
    emoji: "🍄",
    count: 14,
    timeLimit: 65,
    arenaColor: "#dff0d0",
    ringColor: "#7bb661",
    postA: "#57cc7a",
    postB: "#f5f0e6",
    collectibleColors: ["#ef476f", "#f78c6b", "#e84855"],
    collectibleEmissive: "#ff6f91",
    hazard: { type: "roamers", count: 3, speed: 3.1, size: 0.55 },
    hazardColor: "#8338ec",
    hazardAccent: "#b57bff",
  },
  {
    id: "cog",
    title: "Cog Catastrophe",
    pitch:
      "The clockwork's come loose! Collect the bolts to set it right — but TWO gear-arms are swinging now. Twice the fun!",
    collectibleName: "bolts",
    emoji: "🔩",
    count: 10,
    timeLimit: 52,
    arenaColor: "#c8ccd4",
    ringColor: "#8a909c",
    postA: "#5a6070",
    postB: "#e0a03c",
    collectibleColors: ["#e0a03c", "#c0c4cc", "#9aa0ad"],
    collectibleEmissive: "#ffcf6b",
    hazard: { type: "spinner", count: 2, speed: 1.0, length: 5.6 },
    hazardColor: "#6a7080",
    hazardAccent: "#e0a03c",
  },
  {
    id: "bubbletrouble",
    title: "Bubble Trouble",
    pitch:
      "Bubble's made a mess of shimmering orbs! Pop them all — but he's set FIVE bouncy troublemakers loose. Quick feet, friends!",
    collectibleName: "bubbles",
    emoji: "🫧",
    count: 12,
    timeLimit: 55,
    arenaColor: "#cdeef0",
    ringColor: "#5bb8c4",
    postA: "#2ec4b6",
    postB: "#bfe8ff",
    collectibleColors: ["#7bdff2", "#bfe8ff", "#2ec4b6", "#a0e7e5"],
    collectibleEmissive: "#bfe8ff",
    hazard: { type: "roamers", count: 5, speed: 4.0, size: 0.42 },
    hazardColor: "#ff7bac",
    hazardAccent: "#ff5a5f",
  },
];

export function randomAdventure(): AdventureConfig {
  return ADVENTURES[Math.floor(Math.random() * ADVENTURES.length)];
}
