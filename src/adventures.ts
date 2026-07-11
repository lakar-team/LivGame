// The pool of co-op adventures Caine can conjure. One config-driven arena
// engine (see AdventureScene) but genuinely different games: the `objective`
// changes what you're doing, and the `hazard` changes what's chasing you.

export type Hazard =
  | { type: "spinner"; count: number; speed: number; length: number }
  | { type: "orbiters"; count: number; radius: number; speed: number; size: number }
  | { type: "roamers"; count: number; speed: number; size: number };

export type Objective = "collect" | "survive" | "charge";

export interface AdventureConfig {
  id: string;
  title: string;
  pitch: string; // Caine's spiel in the hub
  objective: Objective;
  emoji: string;
  timeLimit: number;
  arenaColor: string;
  ringColor: string;
  postA: string;
  postB: string;
  hazard: Hazard;
  hazardColor: string;
  hazardAccent: string;
  // collect
  count?: number;
  collectibleName?: string;
  collectibleColors?: string[];
  collectibleEmissive?: string;
  // survive
  hearts?: number;
  // charge
  chargeSeconds?: number; // seconds of joint beacon-holding to reach 100%
}

export const ADVENTURES: AdventureConfig[] = [
  {
    id: "gumball",
    title: "The Gumball Gauntlet",
    pitch:
      "Scoop up every last gumball before the clock runs out — and do mind the taffy spinner, it has a WICKED swing!",
    objective: "collect",
    emoji: "🍬",
    count: 12,
    collectibleName: "gumballs",
    collectibleColors: ["#ff5a5f", "#ffd54a", "#2ec4b6", "#8338ec", "#ff9f1c", "#5c6bc0"],
    collectibleEmissive: "#ffffff",
    timeLimit: 60,
    arenaColor: "#f9d5e5",
    ringColor: "#d989b5",
    postA: "#e84855",
    postB: "#f5f0e6",
    hazard: { type: "spinner", count: 1, speed: 0.85, length: 6.2 },
    hazardColor: "#ff7bac",
    hazardAccent: "#e84855",
  },
  {
    id: "starlight",
    title: "Starlight Scramble",
    pitch:
      "The night sky spilled its stars across my arena! Gather them all — but weave between the wandering comets, they DO smart.",
    objective: "collect",
    emoji: "⭐",
    count: 10,
    collectibleName: "stars",
    collectibleColors: ["#ffe066", "#fff3b0", "#ffd54a"],
    collectibleEmissive: "#ffd54a",
    timeLimit: 55,
    arenaColor: "#20264d",
    ringColor: "#3a4a8c",
    postA: "#ffd54a",
    postB: "#6a7bd8",
    hazard: { type: "orbiters", count: 4, radius: 5.2, speed: 0.7, size: 0.55 },
    hazardColor: "#8ecbff",
    hazardAccent: "#ffffff",
  },
  {
    id: "fungus",
    title: "Fungus Frenzy",
    pitch:
      "My mushroom patch is RIPE! Pluck every last one before time's up — but the spore-blobs bounce about with reckless abandon.",
    objective: "collect",
    emoji: "🍄",
    count: 14,
    collectibleName: "mushrooms",
    collectibleColors: ["#ef476f", "#f78c6b", "#e84855"],
    collectibleEmissive: "#ff6f91",
    timeLimit: 65,
    arenaColor: "#dff0d0",
    ringColor: "#7bb661",
    postA: "#57cc7a",
    postB: "#f5f0e6",
    hazard: { type: "roamers", count: 3, speed: 3.1, size: 0.55 },
    hazardColor: "#8338ec",
    hazardAccent: "#b57bff",
  },
  {
    id: "bubbletrouble",
    title: "Bubble Trouble",
    pitch:
      "Bubble's made a mess of shimmering orbs! Pop them all — but he's set FIVE bouncy troublemakers loose. Quick feet, friends!",
    objective: "collect",
    emoji: "🫧",
    count: 12,
    collectibleName: "bubbles",
    collectibleColors: ["#7bdff2", "#bfe8ff", "#2ec4b6", "#a0e7e5"],
    collectibleEmissive: "#bfe8ff",
    timeLimit: 55,
    arenaColor: "#cdeef0",
    ringColor: "#5bb8c4",
    postA: "#2ec4b6",
    postB: "#bfe8ff",
    hazard: { type: "roamers", count: 5, speed: 4.0, size: 0.42 },
    hazardColor: "#ff7bac",
    hazardAccent: "#ff5a5f",
  },
  {
    id: "cog",
    title: "Cog Catastrophe",
    pitch:
      "No collecting this time — just SURVIVE! Two gear-arms are swinging and they won't stop. Last until the whistle with hearts to spare!",
    objective: "survive",
    emoji: "❤️",
    hearts: 4,
    timeLimit: 40,
    arenaColor: "#c8ccd4",
    ringColor: "#8a909c",
    postA: "#5a6070",
    postB: "#e0a03c",
    hazard: { type: "spinner", count: 2, speed: 1.05, length: 5.6 },
    hazardColor: "#6a7080",
    hazardAccent: "#e0a03c",
  },
  {
    id: "beacon",
    title: "Beacon Bash",
    pitch:
      "A job for TWO! Each of you plant yourself on a beacon and hold it — together — to charge the crystal. Mind the comets knocking you loose!",
    objective: "charge",
    emoji: "⚡",
    chargeSeconds: 7,
    timeLimit: 50,
    arenaColor: "#241a3a",
    ringColor: "#5b3a8c",
    postA: "#8338ec",
    postB: "#ffd54a",
    hazard: { type: "orbiters", count: 3, radius: 4.7, speed: 0.85, size: 0.5 },
    hazardColor: "#b57bff",
    hazardAccent: "#ffd54a",
  },
];

export function randomAdventure(): AdventureConfig {
  return ADVENTURES[Math.floor(Math.random() * ADVENTURES.length)];
}
