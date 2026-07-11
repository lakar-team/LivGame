import { create } from "zustand";
import type { AdventureConfig } from "../adventures";
import { ADVENTURES, randomAdventure } from "../adventures";

export type GamePhase = "creation" | "gallery" | "intro" | "hub" | "adventure";

export type HatId = "none" | "jester" | "tophat" | "crown" | "bow";
export type OutfitId = "jester" | "suit" | "dress" | "overalls";
export type FaceId = "happy" | "anxious" | "cool" | "cyclops";
export type HairId =
  | "bald"
  | "short"
  | "long"
  | "ponytail"
  | "bun"
  | "afro"
  | "mohawk"
  | "spiky";

export interface CharacterAppearance {
  name: string;
  headColor: string;
  primaryColor: string;
  accentColor: string;
  hair: HairId;
  hairColor: string;
  hat: HatId;
  outfit: OutfitId;
  face: FaceId;
}

export type PlayerId = "p1" | "p2";
export type AdventureResult = "won" | "lost";

interface GameState {
  phase: GamePhase;
  p1: CharacterAppearance;
  p2: CharacterAppearance;
  muted: boolean;
  adventuresWon: number;
  lastAdventureResult: AdventureResult | null;
  currentAdventure: AdventureConfig;
  setPhase: (phase: GamePhase) => void;
  updateCharacter: (id: PlayerId, partial: Partial<CharacterAppearance>) => void;
  setMuted: (muted: boolean) => void;
  rollAdventure: () => void;
  finishAdventure: (result: AdventureResult) => void;
  clearAdventureResult: () => void;
}

export const DEFAULT_P1: CharacterAppearance = {
  name: "",
  headColor: "#f2c9a1",
  primaryColor: "#ff5a5f",
  accentColor: "#2ec4b6",
  hair: "short",
  hairColor: "#3b2412",
  hat: "jester",
  outfit: "jester",
  face: "anxious",
};

export const DEFAULT_P2: CharacterAppearance = {
  name: "Player 2",
  headColor: "#ffe0bd",
  primaryColor: "#5c6bc0",
  accentColor: "#ffb703",
  hair: "long",
  hairColor: "#d9a441",
  hat: "none",
  outfit: "suit",
  face: "happy",
};

export const useGameStore = create<GameState>((set) => ({
  phase: "creation",
  p1: DEFAULT_P1,
  p2: DEFAULT_P2,
  muted: false,
  adventuresWon: 0,
  lastAdventureResult: null,
  currentAdventure: ADVENTURES[0],
  setPhase: (phase) => set({ phase }),
  updateCharacter: (id, partial) =>
    set((state) => ({ [id]: { ...state[id], ...partial } }) as Partial<GameState>),
  setMuted: (muted) => set({ muted }),
  rollAdventure: () => set({ currentAdventure: randomAdventure() }),
  finishAdventure: (result) =>
    set((state) => ({
      lastAdventureResult: result,
      adventuresWon: state.adventuresWon + (result === "won" ? 1 : 0),
      phase: "hub",
    })),
  clearAdventureResult: () => set({ lastAdventureResult: null }),
}));
